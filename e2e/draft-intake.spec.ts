import { expect, test } from '@playwright/test';
import { firstId, secondId, photo, prepare } from './intake-session';

test('batch keeps successful drafts, retries only failures and reuses the existing editor', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await prepare(page, 'en', true);
  const requests: Array<Array<{ id: string }>> = [];
  await page.route('**/api/items/intake/', async route => {
    const rows = route.request().postDataJSON().items;
    requests.push(rows);
    await route.fulfill({ json: { results: rows.map((row: { id: string }) =>
      row.id === secondId && requests.length === 1
        ? { id: row.id, status: 'invalid', errors: { price: ['Invalid price'] } }
        : { id: row.id, status: 'created', draft_id: row.id }) } });
  });
  await page.goto('/add-item');
  const panel = page.getByRole('region', { name: 'Multiple item drafts' });
  await panel.getByRole('button', { name: /^Save draft/ }).click();
  await expect(panel.getByText('1/2 drafts saved')).toBeVisible();
  await expect(panel.getByRole('alert')).toContainText('Check these fields: Price');
  await panel.getByLabel('Price (optional)', { exact: true }).fill('45');
  await panel.getByRole('button', { name: /^Save draft/ }).click();
  await expect(panel.getByText('2/2 drafts saved')).toBeVisible();
  expect(requests.map(rows => rows.map(row => row.id))).toEqual([[firstId, secondId], [secondId]]);
  await expect(page.getByTestId('listing-editor-workspace')).toHaveCSS('opacity', '1');
  await panel.screenshot({ path: testInfo.outputPath('batch-desktop.png') });
  await panel.getByRole('link', { name: 'Review draft' }).first().click();
  await expect(page).toHaveURL(new RegExp(`edit=${firstId}`));
  await expect(page.getByRole('heading', { name: 'Review listing', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Back to batch' })).toBeVisible();
  await page.goBack();
  await expect(panel).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publish Item' })).toHaveCount(0);
  await panel.getByRole('link', { name: 'Review draft' }).first().click();
  await page.getByRole('button', { name: 'Back to batch' }).click();
  await expect(panel.getByText('2/2 drafts saved')).toBeVisible();
  expect(errors).toEqual([]);
});

test('browser Back during an edit still updates the saved row without changing its sibling', async ({ page }) => {
  await prepare(page, 'en', true);
  await page.route('**/api/items/intake/', async route => {
    const rows = route.request().postDataJSON().items;
    await route.fulfill({ json: { results: rows.map(({ id }) => ({ id, status: 'created', draft_id: id })) } });
  });
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route(`**/api/items/${firstId}/`, async route => {
    if (route.request().method() !== 'PATCH') return route.fallback();
    const body = route.request().postDataJSON();
    await pending;
    await route.fulfill({ json: { ...body, id: firstId, status: 'draft', platforms: [], publish_results: [] } });
  });
  await page.goto('/add-item');
  const panel = page.getByRole('region', { name: 'Multiple item drafts' });
  await panel.getByRole('button', { name: 'Save drafts (2)' }).click();
  await panel.getByRole('link', { name: 'Review draft' }).first().click();
  await page.locator('#description').fill('Missing light bulb');
  const request = page.waitForRequest(req => req.method() === 'PATCH');
  await page.getByRole('button', { name: 'Save in FlipIt', exact: true }).click();
  expect((await request).postDataJSON().price).toBeNull();
  await page.goBack();
  await expect(panel).toBeVisible();
  release();
  await expect(panel.getByRole('group').first().getByText('Missing light bulb')).toBeVisible();
  await expect(panel.getByRole('group').nth(1).getByText('Small scratch on the base.')).toBeVisible();
  await page.reload();
  await expect(panel.getByText('Missing light bulb')).toBeVisible();
});

test('Polish mobile upload survives uncertain save and reload without a new retry ID', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await prepare(page, 'pl');
  await page.route('**/api/get-presigned-url/', route => route.fulfill({ json: { url: 'http://127.0.0.1:4173/test-photo-upload', key: `uploads/${firstId}.jpg` } }));
  await page.route('**/test-photo-upload', route => route.fulfill({ status: 200, body: '' }));
  const requestIds: string[] = [];
  await page.route('**/api/items/intake/', async route => {
    const id = route.request().postDataJSON().items[0].id;
    requestIds.push(id);
    if (requestIds.length === 1) await route.abort('failed');
    else await route.fulfill({ json: { results: [{ id, status: 'existing', draft_id: id }] } });
  });
  await page.goto('/pl/dodaj-ogloszenie');
  await page.getByRole('button', { name: 'Dodaj kolejny przedmiot', exact: true }).click();
  const panel = page.getByRole('region', { name: 'Szkice wielu przedmiotów' });
  const imageBuffer = await page.screenshot({ type: 'jpeg' });
  await panel.getByRole('group', { name: 'Przedmiot 1', exact: true }).locator('input[type=file]').setInputFiles({ name: 'test-item.jpg', mimeType: 'image/jpeg', buffer: imageBuffer });
  await panel.getByLabel('Tytuł (opcjonalnie)', { exact: true }).first().fill('Lampa');
  await expect(panel.getByRole('button', { name: /^Zapisz szkic/ })).toBeEnabled();
  await expect(page.getByTestId('listing-editor-workspace')).toHaveCSS('opacity', '1');
  await panel.screenshot({ path: testInfo.outputPath('batch-mobile-pl.png') });
  await panel.getByRole('button', { name: /^Zapisz szkic/ }).click();
  await expect(panel.getByRole('alert')).toContainText('Zapis nie został potwierdzony');
  await page.reload();
  await expect(panel.getByLabel('Tytuł (opcjonalnie)', { exact: true }).first()).toBeDisabled();
  await panel.getByRole('button', { name: 'Zapisz / ponów wybrane', exact: true }).click();
  await expect(panel.getByText('1/2 szkiców zapisanych')).toBeVisible();
  expect(requestIds).toHaveLength(2);
  expect(requestIds[1]).toBe(requestIds[0]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('clicking a later draft photo picker uploads to that item only', async ({ page }) => {
  await prepare(page);
  await page.route('**/api/get-presigned-url/', route => route.fulfill({ json: { url: 'http://127.0.0.1:4173/test-photo-upload', key: `uploads/${secondId}.jpg` } }));
  await page.route('**/test-photo-upload', route => route.fulfill({ status: 200, body: '' }));
  await page.goto('/add-item');
  await page.getByRole('button', { name: 'Add another item', exact: true }).click();
  const panel = page.getByRole('region', { name: 'Multiple item drafts' });
  const imageBuffer = await page.screenshot({ type: 'jpeg' });
  const pickerPromise = page.waitForEvent('filechooser');
  await panel.getByText('Click or drag photos here', { exact: true }).nth(1).click();
  const picker = await pickerPromise;
  await picker.setFiles({ name: 'second-item.jpg', mimeType: 'image/jpeg', buffer: imageBuffer });
  await expect(panel.getByRole('button', { name: /^Save draft/ })).toBeEnabled();
  const groups = panel.getByRole('group');
  await expect(groups.nth(0).getByRole('img', { name: 'Item photo 1', exact: true })).toHaveCount(0);
  await expect(groups.nth(0).getByText('0/10 photos', { exact: true })).toBeVisible();
  await expect(groups.nth(1).getByRole('img', { name: 'Item photo 1', exact: true })).toHaveAttribute('src', photo(secondId).url);
});

for (const mode of ['Single item', 'Multiple drafts']) {
  test(`${mode}: pending and failed uploads keep previews, and the same file can be retried`, async ({ page }) => {
    await prepare(page);
    let releasePresign!: () => void;
    const holdPresign = new Promise<void>(resolve => { releasePresign = resolve; });
    let presignStarted!: () => void;
    const pendingPresign = new Promise<void>(resolve => { presignStarted = resolve; });
    let attempts = 0;
    await page.route('**/api/get-presigned-url/', async route => {
      attempts += 1;
      if (attempts === 1) {
        presignStarted();
        await holdPresign;
        await route.fulfill({ status: 500, json: { detail: 'Temporary upload failure' } });
      } else {
        await route.fulfill({ json: { url: 'http://127.0.0.1:4173/test-photo-upload', key: `uploads/${firstId}.jpg` } });
      }
    });
    await page.route('**/test-photo-upload', route => route.fulfill({ status: 200, body: '' }));
    await page.goto('/add-item');
    if (mode === 'Multiple drafts') await page.getByRole('button', { name: 'Add another item', exact: true }).click();
    const imageBuffer = await page.screenshot({ type: 'jpeg' });
    const imageFile = { name: 'retry-item.jpg', mimeType: 'image/jpeg', buffer: imageBuffer };
    const uploader = mode === 'Multiple drafts'
      ? page.getByRole('group', { name: 'Item 1', exact: true })
      : page.locator('form');
    await uploader.locator('input[type=file]').setInputFiles(imageFile);
    await pendingPresign;
    await expect(page.getByRole('button', { name: 'Add another item', exact: true })).toBeDisabled();
    const preview = page.getByRole('img', { name: 'Item photo 1', exact: true });
    const blobUrl = (await preview.getAttribute('src'))!;
    expect(blobUrl).toMatch(/^blob:/);
    const previewExists = () => page.evaluate(async url => {
      try { return (await fetch(url)).ok; } catch { return false; }
    }, blobUrl);
    expect(await previewExists()).toBe(true);
    releasePresign();
    await expect(page.getByText('Temporary upload failure', { exact: true })).toBeVisible();
    expect(await previewExists()).toBe(true);
    await page.getByRole('button', { name: 'Remove photo', exact: true }).click();
    await expect(preview).toHaveCount(0);
    expect(await previewExists()).toBe(false);
    const pickerPromise = page.waitForEvent('filechooser');
    await uploader.getByText('Click or drag photos here', { exact: true }).click();
    await (await pickerPromise).setFiles(imageFile);
    await expect(preview).toHaveAttribute('src', photo(firstId).url);
    expect(attempts).toBe(2);
  });
}

test('one item grows into several without losing inputs, generating AI or needing a mode switch', async ({ page }, testInfo) => {
  await prepare(page);
  const proposals: unknown[] = [];
  await page.route('**/api/items/propose/', async route => {
    proposals.push(route.request().postDataJSON());
    await route.abort();
  });
  await page.route('**/api/get-presigned-url/', route => route.fulfill({ json: { url: 'http://127.0.0.1:4173/test-photo-upload', key: `uploads/${firstId}.jpg` } }));
  await page.route('**/test-photo-upload', route => route.fulfill({ status: 200, body: '' }));
  await page.goto('/add-item');
  await expect(page.getByRole('button', { name: /^(One item|Multiple drafts)$/ })).toHaveCount(0);
  await expect(page.locator('input[type=file]')).toHaveCount(1);
  await page.getByLabel('Title (optional)', { exact: true }).fill('Desk lamp');
  await page.getByLabel('Expected Price (optional)', { exact: true }).fill('0');
  await page.getByRole('combobox', { name: 'Currency', exact: true }).click();
  await page.getByRole('option', { name: 'EUR', exact: true }).click();
  const imageBuffer = await page.screenshot({ type: 'jpeg' });
  await page.locator('input[type=file]').setInputFiles({ name: 'lamp.jpg', mimeType: 'image/jpeg', buffer: imageBuffer });
  const add = page.getByRole('button', { name: 'Add another item', exact: true });
  await expect(add).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Prepare draft', exact: true })).toBeEnabled();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: testInfo.outputPath('one-item-actions.png'), fullPage: true });
  await add.click();
  const first = page.getByRole('group', { name: 'Item 1 — Desk lamp', exact: true });
  const second = page.getByRole('group', { name: 'Item 2', exact: true });
  await expect(second).toBeFocused();
  await expect(first.getByRole('button', { name: 'Edit · Item 1' })).toHaveAttribute('aria-expanded', 'false');
  await first.getByRole('button', { name: 'Edit · Item 1' }).click();
  await expect(first.getByLabel('Title (optional)', { exact: true })).toHaveValue('Desk lamp');
  await expect(first.getByLabel('Price (optional)', { exact: true })).toHaveValue('0');
  await expect(first.getByRole('img', { name: 'Item photo 1', exact: true })).toHaveAttribute('src', photo(firstId).url);
  const secondCurrency = second.getByRole('combobox', { name: 'Currency' });
  await expect(secondCurrency).toHaveText('EUR');
  await secondCurrency.click();
  await page.getByRole('option', { name: 'USD', exact: true }).click();
  await expect(secondCurrency).toHaveText('USD');
  await expect(first.getByRole('combobox', { name: 'Currency' })).toHaveText('EUR');
  await expect(second.getByLabel('Title (optional)', { exact: true })).toBeEmpty();
  await expect(add).toHaveCount(1);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: testInfo.outputPath('progressive-intake.png'), fullPage: true });
  await page.reload();
  await first.getByRole('button', { name: 'Edit · Item 1' }).click();
  await expect(first.getByLabel('Title (optional)', { exact: true })).toHaveValue('Desk lamp');
  await expect(second).toBeVisible();
  expect(proposals).toEqual([]);
});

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
  await expect(page.getByRole('switch')).not.toBeChecked();
  await page.locator('input[type=file]').setInputFiles({ name: 'lamp.jpg', mimeType: 'image/jpeg', buffer: await page.screenshot({ type: 'jpeg' }) });
  await page.getByRole('button', { name: 'Prepare draft', exact: true }).click();
  await expect(page.getByTestId('listing-editor-workspace').getByRole('status')).toContainText('Preparing your draft');
  finishAnalysis();
  await expect(page.getByRole('heading', { name: 'Review listing', exact: true })).toBeVisible();
  await expect(page.getByText('Draft created in My Listings. Nothing has been published.')).toBeVisible();
  expect(payload).toMatchObject({ title: 'Lamp', images: [photo(firstId).url], currency: 'USD', generate_enhanced_image: false });
});

test('removal protects entered details and the ten-item limit explains the disabled action', async ({ page }) => {
  await prepare(page);
  await page.goto('/add-item');
  await page.getByLabel('Title (optional)', { exact: true }).fill('Keep this lamp');
  const add = page.getByRole('button', { name: 'Add another item', exact: true });
  await add.click();
  const first = page.getByRole('group', { name: 'Item 1 — Keep this lamp', exact: true });
  await first.getByRole('button', { name: 'Edit · Item 1' }).click();
  await first.getByRole('button', { name: 'Remove item', exact: true }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog.getByRole('heading', { name: 'Remove this item?', exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Keep item', exact: true }).click();
  await expect(first).toBeVisible();
  await expect(first.getByRole('button', { name: 'Remove item', exact: true })).toBeFocused();
  for (let count = 2; count < 10; count += 1) await add.click();
  await expect(add).toBeDisabled();
  await expect(page.getByText('10 items added. Save these drafts before starting more.', { exact: true })).toBeVisible();
  await first.getByRole('button', { name: 'Edit · Item 1' }).click();
  await first.getByRole('button', { name: 'Remove item', exact: true }).click();
  await dialog.getByRole('button', { name: 'Remove item', exact: true }).click();
  await expect(first).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Multiple item drafts' }).getByRole('group')).toHaveCount(9);
  await expect(add).toBeEnabled();
});

test('finishing a group can start one fresh item without restoring old inputs', async ({ page }) => {
  await prepare(page, 'en', true);
  await page.route('**/api/items/intake/', async route => {
    const rows = route.request().postDataJSON().items;
    await route.fulfill({ json: { results: rows.map((row: { id: string }) => ({ id: row.id, status: 'created', draft_id: row.id })) } });
  });
  await page.goto('/add-item');
  await page.getByRole('button', { name: /^Save draft/ }).click();
  await page.getByRole('button', { name: 'Add more items', exact: true }).click();
  await expect(page.locator('input[type=file]')).toHaveCount(1);
  await expect(page.getByLabel('Title (optional)', { exact: true })).toBeEmpty();
  await expect(page.getByRole('button', { name: 'Prepare draft', exact: true })).toBeDisabled();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Add another item', exact: true })).toBeVisible();
  await expect(page.getByLabel('Title (optional)', { exact: true })).toBeEmpty();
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
