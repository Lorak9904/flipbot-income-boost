import { expect, test, type Page } from '@playwright/test';

const user = { id: 'intake-browser-test', name: 'Intake Tester', email: 'intake@example.com', provider: 'email', language: 'en' };
const firstId = 'd6ad4583-ff23-4fdb-baa5-814a38b492f8';
const secondId = '214114b0-e6af-4fd6-b722-4e91ad97f365';
const photo = (id: string) => ({ id, url: `https://images.myflipit.live/uploads/${id}.jpg`, isUploaded: true });
const item = (id: string, title: string) => ({
  id, title, description: 'Small scratch on the base.', price: '', currency: 'PLN',
  images: [photo(id)], selected: true, state: 'draft',
});

async function prepare(page: Page, language = 'en') {
  const account = { ...user, language };
  const jwt = `header.${Buffer.from(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64')}.test`;
  await page.addInitScript(({ account, jwt }) => {
    localStorage.setItem('flipit_token', jwt);
    localStorage.setItem('flipit_user', JSON.stringify(account));
    localStorage.setItem('flipit_cookie_consent', 'essential');
    document.cookie = `lang=${account.language}; path=/`;
  }, { account, jwt });
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') {
      if (route.request().resourceType() === 'image') {
        await route.fulfill({ contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64') });
      } else await route.abort();
      return;
    }
    if (!url.pathname.startsWith('/api/')) { await route.continue(); return; }
    let body: unknown = {};
    if (url.pathname === '/api/auth/user/') body = account;
    if (url.pathname === '/api/user/profile/') body = { ...account, first_listing_coach_state: { status: 'dismissed', open: false } };
    if (url.pathname.startsWith('/api/credits/')) body = { plan: 'start', publish_remaining: 5, image_remaining: 5 };
    if (url.pathname === '/api/platforms/health-check/') body = { platforms: {} };
    if (url.pathname === '/api/platforms/capabilities/') body = { version: 1, operations: [], marketplaces: Object.fromEntries(['ebay', 'allegro', 'vinted', 'olx', 'etsy', 'facebook'].map(name => [name, { overall_status: 'beta', capabilities: {} }])) };
    if (url.pathname === `/api/items/${firstId}/`) body = {
      ...item(firstId, 'Lamp'), uuid: firstId, status: 'draft', images: [photo(firstId)],
      price: null, brand: null, condition: null, category: null, size: null, platforms: [], publish_results: [], marketplace_attributes: {},
    };
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
  });
}

test('a single item still continues through the existing AI review flow', async ({ page }) => {
  await prepare(page);
  let payload: Record<string, unknown> | undefined;
  let finishAnalysis!: () => void;
  const analysisPending = new Promise<void>(resolve => { finishAnalysis = resolve; });
  await page.route('**/api/get-presigned-url/', route => route.fulfill({ json: { url: 'http://127.0.0.1:4173/test-photo-upload', key: `uploads/${firstId}.jpg` } }));
  await page.route('**/test-photo-upload', route => route.fulfill({ status: 200, body: '' }));
  await page.route('**/api/items/propose/', async route => {
    payload = route.request().postDataJSON();
    await analysisPending;
    await route.fulfill({ json: { title: 'Lamp', description: 'Desk lamp', draft_id: firstId, currency: 'USD', images: [photo(firstId).url] } });
  });
  await page.goto('/add-item');
  await page.getByLabel('Title (optional)', { exact: true }).fill('Lamp');
  await page.getByRole('switch').uncheck();
  await page.locator('input[type=file]').setInputFiles({ name: 'lamp.jpg', mimeType: 'image/jpeg', buffer: await page.screenshot({ type: 'jpeg' }) });
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByTestId('listing-editor-workspace').getByRole('status')).toContainText('Preparing your draft');
  finishAnalysis();
  await expect(page.getByRole('heading', { name: 'Review listing', exact: true })).toBeVisible();
  expect(payload).toMatchObject({ title: 'Lamp', images: [photo(firstId).url], currency: 'USD', generate_enhanced_image: false });
});

test('seller compares an enhancement and decides whether it enters the gallery', async ({ page }) => {
  await prepare(page);
  const original = photo(firstId).url;
  const enhanced = photo(secondId).url;
  const requests: unknown[] = [];
  await page.route(`**/api/items/${firstId}/enhance-images/`, async route => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({ json: { enhanced_images: [enhanced], all_images: [original, enhanced] } });
  });

  await page.goto(`/add-item?edit=${firstId}`);
  const firstPhoto = page.getByRole('button', { name: 'Item photo 1', exact: true });
  const secondPhoto = page.getByRole('button', { name: 'Item photo 2', exact: true });
  const enhance = page.getByRole('button', { name: 'Create an AI-enhanced version (1 credit)', exact: true }).first();
  const comparison = page.getByRole('dialog', { name: 'Compare photos' });

  await expect(firstPhoto).toBeVisible();
  await enhance.click();
  await expect(comparison.getByRole('img', { name: 'Original' })).toHaveAttribute('src', original);
  await expect(comparison.getByRole('img', { name: 'Enhanced' })).toHaveAttribute('src', enhanced);
  await comparison.getByRole('button', { name: 'Keep original only' }).click();
  await expect(secondPhoto).toHaveCount(0);

  await enhance.click();
  await comparison.getByRole('button', { name: 'Add enhanced photo' }).click();
  await expect(firstPhoto.getByRole('img')).toHaveAttribute('src', original);
  await expect(secondPhoto.getByRole('img')).toHaveAttribute('src', enhanced);
  expect(requests).toEqual([
    { source_image_url: original, preview_only: true },
    { source_image_url: original, preview_only: true },
  ]);

  await firstPhoto.focus();
  await page.keyboard.press('Enter');
  const lightbox = page.getByRole('dialog', { name: 'Photo preview' });
  await expect(lightbox.getByRole('button', { name: 'Close', exact: true })).toHaveCount(1);
  await expect(lightbox.getByRole('img', { name: 'Photo 1 of 2' })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(lightbox.getByRole('img', { name: 'Photo 2 of 2' })).toHaveAttribute('src', enhanced);
  await page.keyboard.press('Escape');
  await expect(lightbox).toBeHidden();
  await expect(firstPhoto).toBeFocused();
});
