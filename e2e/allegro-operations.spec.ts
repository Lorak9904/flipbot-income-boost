import { expect, test } from '@playwright/test';
import { firstId, photo, prepare } from './intake-session';

test('missing Allegro policies block only publishing and allow saving a draft', async ({ page }) => {
  await prepare(page);
  let saved = 0;
  let published = 0;
  await page.route('**/api/platforms/health-check/**', route => route.fulfill({ json: {
    platforms: { allegro: { stored: true, connected: true, status: 'valid' } },
  } }));
  await page.route('**/api/platforms/capabilities/**', route => route.fulfill({ json: {
    version: 1, marketplaces: Object.fromEntries(['allegro', 'etsy', 'ebay', 'facebook', 'vinted', 'olx'].map(name => [
      name, { overall_status: 'beta', capabilities: name === 'allegro' ? {
        publish: { status: 'beta', available: true, reason_code: 'implemented_not_certified' },
      } : {} },
    ])),
  } }));
  await page.route('**/api/platforms/allegro/seller-settings/**', route => route.fulfill({
    json: { marketplace_id: 'allegro-pl', shipping_rates_id: 'saved', return_policy_id: '', implied_warranty_id: '' },
  }));
  await page.route('**/api/items/publish/', route => {
    published++;
    return route.abort();
  });
  await page.route(`**/api/items/${firstId}/`, route => {
    if (route.request().method() === 'PATCH') saved++;
    return route.fulfill({ json: {
      id: firstId, uuid: firstId, title: 'Desk lamp', description: 'Lamp with original shade',
      images: [photo(firstId)], price: 99, currency: 'PLN', status: 'draft', platforms: [],
      condition: 'good', publish_results: [], platform_listing_overrides: { allegro: { marketplace_id: 'allegro-pl' } },
    } });
  });
  await page.goto(`/add-item?edit=${firstId}&mode=republish&publish=allegro`);
  const notice = page.locator('#review-allegro-settings');
  await expect(notice.getByRole('link', { name: /Return policy/ })).toHaveAttribute('href', 'https://salescenter.allegro.com/returns-terms');
  await expect(notice.getByRole('link', { name: /Complaint policy/ })).toHaveAttribute('href', 'https://salescenter.allegro.com/complaints-terms');
  await expect(notice.getByText(/Shipping price list/)).toHaveCount(0);
  await expect(notice.getByRole('link', { name: /in FlipIt/ })).toHaveAttribute('href', /platform-settings\/allegro$/);
  await expect(page.getByRole('button', { name: 'Publish Item' })).toBeDisabled();
  await page.getByRole('button', { name: 'Save in FlipIt' }).click();
  await expect.poll(() => saved).toBe(1);
  expect(published).toBe(0);
});

for (const operation of ['update', 'end'] as const) {
  test(`Allegro ${operation} waits for confirmation and cannot be repeated after reload`, async ({ page }) => {
    await prepare(page);
    const writes: string[] = [];
    let pending = false;
    let checked = false;
    await page.route('**/api/platforms/capabilities/', route => {
      const available = { available: true, status: 'beta' };
      const marketplaces = Object.fromEntries(['allegro', 'etsy', 'ebay', 'facebook', 'vinted', 'olx'].map(name => [
        name, { overall_status: 'beta', capabilities: name === 'allegro' ? { update: available, delete: available } : {} },
      ]));
      return route.fulfill({ json: { version: 1, marketplaces } });
    });
    await page.route('**/api/items/**', route => {
      const path = new URL(route.request().url()).pathname;
      if (path === `/api/items/${firstId}/`) {
        return route.fulfill({ json: {
          id: firstId, uuid: firstId, title: 'Desk lamp', description: 'Lamp with original shade',
          images: [photo(firstId)], price: 99, currency: 'PLN', status: 'active', platforms: ['allegro'],
          platform_sync_status: { allegro: { dirty: operation === 'update' } },
          publish_results: [{
            platform: 'allegro', external_id: '4123456',
            status: pending ? 'pending' : checked && operation === 'end' ? 'removed' : 'success',
            response: { code: pending ? `allegro_${operation}_pending` : checked && operation === 'update' ? 'allegro_update_rejected' : undefined },
          }],
        } });
      }
      if (path === '/api/items/refresh-statuses/') {
        expect(route.request().postDataJSON()).toEqual({ item_ids: [firstId], platforms: ['allegro'] });
        checked = true;
        pending = false;
        return route.fulfill({ json: { results: { allegro: { status: operation === 'update' ? 'partial_success' : 'success' } } } });
      }
      const endpoint = operation === 'end' ? 'remove-from-marketplaces' : 'platforms/sync';
      if (path === `/api/items/${firstId}/${endpoint}/`) {
        expect(route.request().postDataJSON().platforms).toEqual(['allegro']);
        writes.push(path);
        pending = true;
        return route.fulfill({ json: { results: { allegro: { status: 'pending', code: `allegro_${operation}_pending` } } } });
      }
      return route.fallback();
    });
    await page.goto('/user/items/' + firstId);
    const end = page.getByRole('button', { name: 'Remove from platform' });
    const menu = page.getByRole('button', { name: 'Listing actions' }).first();
    const update = page.getByRole('menuitem', { name: /Publish changes to Allegro/ });
    await expect(end).toBeVisible();
    if (operation === 'end') {
      await end.click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Remove from Allegro' }).click();
    } else {
      await menu.click();
      await update.click();
    }
    const check = page.getByRole('button', { name: 'Check Allegro status' });
    await expect(check).toBeVisible();
    await expect(page.getByText(/Listing removed from Allegro|Published changes to Allegro/)).toHaveCount(0);
    await page.reload();
    await expect(check).toBeVisible();
    await expect(end).toHaveCount(0);
    await menu.click();
    await expect(update).toHaveCount(0);
    await page.keyboard.press('Escape');
    await check.click();
    await expect(check).toHaveCount(0);
    if (operation === 'update') {
      await expect(page.getByText(/Allegro rejected the changes/)).toBeVisible();
      await expect(end).toBeVisible();
    } else {
      await expect(page.getByText('Removed', { exact: true }).first()).toBeVisible();
      await expect(end).toHaveCount(0);
    }
    expect(writes).toHaveLength(1);
  });
}
