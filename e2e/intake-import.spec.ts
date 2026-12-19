import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { prepare } from './intake-session';
import type { DraftIntakeInput } from '../src/lib/api/draft-intake';

async function openImport(page: Page, pl = false) {
  await prepare(page, pl ? 'pl' : 'en');
  const uploads = new Map<string, Buffer>();
  const saves: DraftIntakeInput[][] = [];
  await page.route('**/api/get-presigned-url/', async route => {
    const key = 'uploads/' + randomUUID() + '.jpg';
    await route.fulfill({ json: { url: 'http://127.0.0.1:4173/' + key, key } });
  });
  await page.route('http://127.0.0.1:4173/uploads/*', async route => {
    uploads.set(new URL(route.request().url()).pathname, route.request().postDataBuffer()!);
    await route.fulfill({ status: 200, body: '' });
  });
  await page.route('**/api/items/intake/', async route => {
    const rows: DraftIntakeInput[] = route.request().postDataJSON().items;
    saves.push(rows);
    await route.fulfill({ json: { results: rows.map(row => ({ id: row.id, draft_id: row.id, status: 'created' })) } });
  });
  await page.goto(pl ? '/pl/dodaj-ogloszenie' : '/add-item');
  await page.getByRole('button', { name: pl ? 'Importuj przedmioty' : 'Import items' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: pl ? 'Wybierz pliki' : 'Choose files' }).waitFor();
  const jpeg = Buffer.from(await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    canvas.getContext('2d').fillRect(0, 0, 40, 40);
    return canvas.toDataURL('image/jpeg').split(',')[1];
  }), 'base64');
  return { dialog, uploads, saves, jpeg, files: dialog.locator('input[accept*=".zip"]') };
}

test('returns pallet keeps every repeated photo name and defect on the right unit, including a retry', async ({ page }, info) => {
  const { dialog, uploads, saves, jpeg, files } = await openImport(page);
  const records = ['folder,title,condition,price,currency'];
  const archive: Record<string, Uint8Array> = {};
  for (let i = 0; i < 10; i++) {
    records.push(['unit-' + i, 'Lamp', ['Dented', 'Like new', 'Missing cord'][i] || 'Used', i + 10, 'USD'].join(','));
    for (const name of ['front', 'back', 'label']) {
      const path = 'unit-' + i + '/' + name + '.jpg';
      archive[path] = Buffer.concat([jpeg, Buffer.from(path)]);
    }
  }
  archive['manifest.csv'] = strToU8(records.join('\n'));
  await files.setInputFiles({ name: 'pallet.zip', mimeType: 'application/zip', buffer: Buffer.from(zipSync(archive)) });
  await dialog.getByRole('button', { name: 'Review items' }).click();
  await expect(dialog.locator('img')).toHaveCount(30);
  expect(uploads.size).toBe(0);
  await dialog.screenshot({ path: info.outputPath('returns-review.png') });
  await page.route('http://127.0.0.1:4173/uploads/*', route => route.abort(), { times: 1 });
  const add = dialog.getByRole('button', { name: 'Add to editor (10)' });
  await add.click();
  await expect(dialog.getByRole('alert')).toContainText('Upload interrupted');
  await add.click();
  await expect(dialog).toHaveCount(0, { timeout: 20000 });
  expect(uploads.size).toBe(30);
  const save = page.getByRole('button', { name: 'Save drafts (10)' });
  await page.route('**/api/items/intake/', async route => {
    saves.push(route.request().postDataJSON().items);
    await route.abort();
  }, { times: 1 });
  await save.click();
  await expect(page.getByText(/Save not confirmed/)).toHaveCount(10);
  await page.reload();
  await page.getByRole('button', { name: 'Save / retry selected' }).click();
  await expect(page.getByText('10/10 drafts saved')).toBeVisible();
  await expect(page.getByText('Condition: Missing cord')).toBeVisible();
  await expect(page.getByText('Save now', { exact: false })).toHaveCount(0);
  await page.getByRole('region', { name: 'Multiple item drafts' }).screenshot({ path: info.outputPath('returns-saved.png') });
  expect(saves[1]).toEqual(saves[0]);
  expect(new Set(saves[1].map(row => row.id)).size).toBe(10);
  for (const [i, row] of saves[1].entries()) {
    expect(row.description).toContain(['Dented', 'Like new', 'Missing cord'][i] || 'Used');
    expect(row.sku).toBeUndefined();
    expect(row.images).toHaveLength(3);
    for (const [index, url] of row.images.entries()) {
      const name = ['front', 'back', 'label'][index];
      expect(uploads.get(new URL(url).pathname)).toEqual(archive['unit-' + i + '/' + name + '.jpg']);
    }
  }
});

test('three lamps from Polish Excel and a photo directory need no retyping', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { dialog, jpeg, files, saves } = await openImport(page, true);
  await dialog.screenshot({ path: info.outputPath('mobile-import-pl.png') });
  const root = info.outputPath('lamps');
  const rows = [['SKU', 'Tytuł', 'Stan', 'Cena', 'Waluta']];
  for (const [i, condition] of ['Brak żarówki', 'Rysa', 'Nowa'].entries()) {
    const id = 'L' + i;
    await mkdir(join(root, id), { recursive: true });
    await writeFile(join(root, id, 'front.jpg'), jpeg);
    rows.push([id, 'Lampa', condition, '39,50', 'PLN']);
  }
  const sheet = zipSync({
    'xl/workbook.xml': strToU8('<workbook xmlns:r="urn:id"><sheets><sheet r:id="r1"/></sheets></workbook>'),
    'xl/_rels/workbook.xml.rels': strToU8('<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/></Relationships>'),
    'xl/worksheets/sheet1.xml': strToU8('<worksheet><sheetData>' + rows.map(row =>
      '<row>' + row.map(value => '<c t="inlineStr"><is><t>' + value + '</t></is></c>').join('') + '</row>'
    ).join('') + '</sheetData></worksheet>'),
  });
  await files.setInputFiles({ name: 'lamps.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from(sheet) });
  await dialog.locator('input[webkitdirectory]').setInputFiles(root);
  await dialog.getByRole('button', { name: 'Sprawdź przedmioty' }).click();
  await expect(dialog.locator('img')).toHaveCount(3);
  await expect(dialog.getByText('Stan: Brak żarówki')).toBeVisible();
  await expect(dialog.getByText(/39,50.*zł/)).toHaveCount(3);
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await dialog.screenshot({ path: info.outputPath('mobile-review-pl.png') });
  await dialog.getByRole('button', { name: 'Dodaj do edytora (3)' }).click();
  const panel = page.getByRole('region', { name: 'Szkice wielu przedmiotów' });
  await expect(panel.getByText('SKU L1')).toBeVisible();
  const include = panel.getByRole('checkbox').nth(1);
  await include.uncheck();
  await expect(panel.getByRole('button', { name: 'Zapisz szkice (2)' })).toBeVisible();
  await include.check();
  const add = panel.getByRole('button', { name: 'Dodaj kolejny przedmiot' });
  const save = panel.getByRole('button', { name: 'Zapisz szkice (3)' });
  await expect(save).toBeVisible();
  expect((await add.boundingBox()).y).toEqual((await save.boundingBox()).y);
  expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await panel.screenshot({ path: info.outputPath('mobile-lamps-pl.png') });
  await save.click();
  await expect(page.getByText('3/3 szkiców zapisanych')).toBeVisible();
  expect(saves[0].map(row => row.description)).toEqual(rows.slice(1).map(row => 'Stan: ' + row[2]));
  expect(saves[0].map(row => row.sku)).toEqual(['L0', 'L1', 'L2']);
  expect(saves[0].every(row => row.price === '39.50' && row.images.length === 1)).toBe(true);
});

test('outlet can correct a loose set of photos before upload', async ({ page }, info) => {
  const { dialog, files, jpeg, saves } = await openImport(page);
  await dialog.screenshot({ path: info.outputPath('desktop-import.png') });
  await files.setInputFiles(['lamp-1', 'lamp-2', 'chair-1', 'radio-1', 'radio-2'].map(name =>
    ({ name: name + '.jpg', mimeType: 'image/jpeg', buffer: jpeg })));
  await dialog.getByRole('button', { name: 'Review items' }).click();
  await expect(dialog.getByRole('button', { name: 'Add to editor (3)' })).toBeVisible();
  await dialog.getByRole('button', { name: /Move lamp-2/ }).click();
  await dialog.getByLabel('Move photo to').selectOption({ label: 'New item' });
  await dialog.getByRole('button', { name: /Move radio-2/ }).click();
  await dialog.getByLabel('Move photo to').selectOption({ label: 'Item 2' });
  await dialog.getByRole('button', { name: 'Add to editor (4)' }).click();
  await page.getByRole('button', { name: 'Edit · Item 2' }).click();
  await page.getByLabel('Known details (optional)').fill('Missing cable');
  await page.getByRole('button', { name: 'Save drafts (4)' }).click();
  await expect(page.getByText('4/4 drafts saved')).toBeVisible();
  expect(saves[0].map(row => row.images.length)).toEqual([1, 2, 1, 1]);
  expect(saves[0].map(row => row.description)).toEqual(['', 'Missing cable', '', '']);
});

test('supplier feed keeps variants and flags stale prices without loading external photos on its own', async ({ page }) => {
  const { dialog, jpeg, saves } = await openImport(page);
  let downloads = 0;
  await page.route('https://supplier.example/**', async route => {
    const request = route.request();
    expect(request.method()).toBe('GET');
    expect(request.headers().authorization).toBeUndefined();
    expect(request.headers().referer).toBeUndefined();
    const headers = { 'Access-Control-Allow-Origin': '*' };
    if (request.url().endsWith('.jpg')) {
      downloads++;
      await route.fulfill({ contentType: 'image/jpeg', body: jpeg, headers });
    } else await route.fulfill({ headers, json: [
      { sku: 'A', title: 'Lamp', variant: 'Gold', price: 44, updated_at: '2021-01-01', currency: 'EUR', photo: 'https://supplier.example/A.jpg' },
      { sku: 'B', title: 'Lamp', variant: 'Silver', currency: 'EUR', photo: 'https://supplier.example/B.jpg' },
    ] });
  });
  await dialog.getByRole('button', { name: 'Link or feed' }).click();
  const link = dialog.getByLabel('Cloud file or inventory feed');
  await link.fill('https://localhost/items');
  await dialog.getByRole('button', { name: 'Load file' }).click();
  await expect(dialog.getByRole('alert')).toContainText('public HTTPS');
  await link.fill('https://supplier.example/items');
  await dialog.getByRole('button', { name: 'Load file' }).click();
  await dialog.getByRole('button', { name: 'Review items' }).click();
  await expect(dialog.getByText(/Price may be out of date/)).toBeVisible();
  await expect(dialog.getByText(/Missing or invalid price/)).toBeVisible();
  expect(downloads).toBe(0);
  await dialog.getByRole('button', { name: 'Load linked photos' }).click();
  await expect(dialog.locator('img')).toHaveCount(2);
  expect(downloads).toBe(2);
  await dialog.getByRole('button', { name: 'Add to editor (2)' }).click();
  await page.getByRole('button', { name: 'Edit · Item 1' }).click();
  await expect(page.getByText(/Price may be out of date/)).toContainText('2021-01-01');
  await page.getByLabel('Price (optional)', { exact: true }).first().fill('42');
  await expect(page.getByText(/Price may be out of date/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Save drafts (2)' }).click();
  await expect(page.getByText('2/2 drafts saved')).toBeVisible();
  expect(saves[0].map(row => [row.description, row.price])).toEqual([['Variant: Gold', '42'], ['Variant: Silver', null]]);
  expect(saves[0][0].price_review).toBeUndefined();
});

test('skipping supplier photos saves both variants and identifies a price-only row before submission', async ({ page }) => {
  const { dialog, files, saves, uploads } = await openImport(page);
  const external: string[] = [];
  page.on('request', request => { if (request.url().startsWith('https://supplier.example/')) external.push(request.url()); });
  const records = [
    'sku,title,variant,price,currency,photo,updated_at',
    'A,Lamp,Gold,34,EUR,https://supplier.example/A.jpg,2021-01-01',
    'B,Lamp,Silver,,EUR,https://supplier.example/B.jpg',
    ',,,20,EUR,',
  ];
  await files.setInputFiles({ name: 'catalog.csv', mimeType: 'text/csv', buffer: Buffer.from(records.join('\n')) });
  await dialog.getByRole('button', { name: 'Review items' }).click();
  await dialog.getByRole('button', { name: 'Skip links and continue' }).click();
  const panel = page.getByRole('region', { name: 'Multiple item drafts' });
  await expect(panel.getByText('Excluded from this save (1)')).toBeVisible();
  await panel.getByRole('button', { name: 'Save drafts (2)' }).click();
  await expect(panel.getByText('2/3 drafts saved')).toBeVisible();
  await expect(panel.getByText(/Price may be out of date/)).toContainText('2021-01-01');
  expect(saves[0][0].price_review).toEqual({ as_of: '2021-01-01' });
  await panel.getByRole('button', { name: /Item 3 · Add a photo/ }).click();
  await panel.getByLabel('Private SKU', { exact: true }).fill('C');
  await panel.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(panel.getByText('3/3 drafts saved')).toBeVisible();
  expect(saves.map(items => items.map(row => [row.sku, row.description, row.price, row.images]))).toEqual([
    [['A', 'Variant: Gold', '34', []], ['B', 'Variant: Silver', null, []]], [['C', '', '20', []]],
  ]);
  expect(uploads.size).toBe(0);
  expect(external).toEqual([]);
});

test('a saved draft exports its caption and uploaded photos without exposing the private SKU', async ({ page }) => {
  const { dialog, files, uploads, jpeg } = await openImport(page);
  await page.context().grantPermissions(['clipboard-write', 'clipboard-read']);
  await page.route('https://images.myflipit.live/uploads/*', route => route.fulfill({
    contentType: 'image/jpeg', headers: { 'Access-Control-Allow-Origin': '*' },
    body: uploads.get(new URL(route.request().url()).pathname),
  }));
  const back = Buffer.concat([jpeg, Buffer.from('second')]);
  const archive = zipSync({
    'manifest.csv': strToU8('sku,title,description,price,currency\nL-1,Lamp,Missing bulb,23,USD'),
    'L-1/front.jpg': jpeg, 'L-1/back.jpg': back,
  });
  await files.setInputFiles({ name: 'lamp.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await dialog.getByRole('button', { name: 'Review items' }).click();
  await dialog.getByRole('button', { name: 'Add to editor (1)' }).click();
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await page.getByText('1/1 drafts saved').waitFor();
  await page.reload();
  await page.getByRole('button', { name: 'Details · Item 1' }).click();
  await page.getByRole('button', { name: 'Copy post text' }).click();
  expect((await page.evaluate(() => navigator.clipboard.readText())).replaceAll('\r', '')).toEqual('Lamp\n\nMissing bulb');
  const file = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download photos' }).click();
  const download = await file;
  expect(download.suggestedFilename()).toBe('photos.zip');
  const photos = unzipSync(await readFile(await download.path()));
  expect(Buffer.from(photos['photo-1.jpg'])).toEqual(jpeg);
  expect(Buffer.from(photos['photo-2.jpg'])).toEqual(back);
});

test('barcode imports a reviewed title without copying third-party photos or a price', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'BarcodeDetector', { value: class {
      async detect() { return [{ format: 'ean_13', rawValue: '4006381333931' }]; }
    } });
  });
  const { dialog, jpeg, uploads } = await openImport(page);
  await page.route('**/api/price-checks/', route => {
    expect(route.request().postDataJSON()).toMatchObject({ search_mode: 'gtin', gtin: '4006381333931' });
    return route.fulfill({ json: { status: 'completed', sampled_items: [{ title: 'Desk lamp', price: 70 }] } });
  });
  await dialog.getByRole('button', { name: 'Barcode', exact: true }).click();
  await dialog.locator('input[type=file]').setInputFiles({ name: 'code.jpg', mimeType: 'image/jpeg', buffer: jpeg });
  await expect(dialog.getByRole('textbox')).toHaveValue('4006381333931');
  await dialog.getByRole('button', { name: 'Look up on eBay' }).click();
  await dialog.getByRole('button', { name: 'Desk lamp' }).click();
  await dialog.getByRole('button', { name: 'Add to editor (1)' }).click();
  await page.getByRole('button', { name: 'Edit · Item 1' }).click();
  await expect(page.getByLabel('Title (optional)', { exact: true })).toHaveValue('Desk lamp');
  await expect(page.getByLabel('Price (optional)', { exact: true })).toBeEmpty();
  await expect(page.getByRole('button', { name: 'Save draft', exact: true })).toBeEnabled();
  expect(uploads.size).toBe(0);
  await page.getByRole('button', { name: 'Remove item' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remove item' }).click();
  await expect(page.getByRole('button', { name: 'Prepare draft' })).toBeVisible();
  await expect(page.getByLabel('Title (optional)', { exact: true })).toBeEmpty();
});

test('phone outlet keeps four captures and one dictated defect separate, then releases the camera', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 200;
    const context = canvas.getContext('2d')!;
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => {
      const stream = canvas.captureStream(12);
      Object.assign(window, { testStream: stream });
      context.fillRect(20, 20, 80, 80);
      return stream;
    } } });
    Object.defineProperty(window, 'SpeechRecognition', { value: class {
      onresult: (event: unknown) => void;
      onend: () => void;
      start() {
        this.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: 'Missing charger' }], { isFinal: true })] });
        this.onend();
      }
    } });
  });
  const { dialog, saves } = await openImport(page);
  await dialog.getByRole('button', { name: 'Camera' }).click();
  for (let i = 0; i < 4; i++) {
    await dialog.getByRole('button', { name: 'Take photo' }).click();
    if (i === 1) {
      await dialog.getByRole('button', { name: 'Dictate' }).click();
      await expect(dialog.getByRole('textbox')).toHaveValue('Missing charger');
      await dialog.screenshot({ path: info.outputPath('mobile-camera.png') });
    }
    await dialog.getByRole('button', { name: i === 3 ? 'Review items' : 'Next item' }).click();
  }
  await expect(dialog.locator('img')).toHaveCount(4);
  await dialog.getByRole('button', { name: 'Skip Item 2' }).click();
  await expect(dialog.getByText('Missing charger')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Undo' }).click();
  await expect(dialog.getByText('Missing charger')).toBeVisible();
  await expect(dialog.locator('img')).toHaveCount(4);
  expect(await page.evaluate(() => (window as Window & { testStream?: MediaStream }).testStream.active)).toBe(false);
  await dialog.getByRole('button', { name: 'Add to editor (4)' }).click();
  const panel = page.getByRole('region', { name: 'Multiple item drafts' });
  await expect(panel.getByText('Missing charger')).toBeVisible();
  expect(await panel.evaluate(el => el.offsetHeight)).toBeLessThan(844);
  await panel.screenshot({ path: info.outputPath('mobile-four-review.png') });
  await page.getByRole('button', { name: 'Save drafts (4)' }).click();
  await expect(page.getByText('4/4 drafts saved')).toBeVisible();
  await expect(panel.getByRole('group').nth(1).getByText('Missing charger')).toBeVisible();
  await expect(panel.locator('img')).toHaveCount(4);
  await panel.screenshot({ path: info.outputPath('mobile-four-saved.png') });
  expect(saves[0].map(row => row.description)).toEqual(['', 'Missing charger', '', '']);
  expect(saves[0].map(row => row.images.length)).toEqual([1, 1, 1, 1]);
});

test('adding a spreadsheet preserves started items, reuses blank slots and can be cancelled', async ({ page }) => {
  const { dialog, files } = await openImport(page);
  await page.keyboard.press('Escape');
  await page.getByLabel('Title (optional)', { exact: true }).fill('Existing radio');
  await page.getByRole('button', { name: 'Add another item' }).click();
  await page.getByRole('button', { name: 'Import items' }).click();
  await expect(dialog.getByText(/9\/10 slots left/)).toBeVisible();
  await files.setInputFiles({ name: 'lamp.csv', mimeType: 'text/csv', buffer: Buffer.from('title,price,currency\nLamp,0,USD') });
  await dialog.getByRole('button', { name: 'Review items' }).click();
  await dialog.getByRole('button', { name: 'Add to editor (1)' }).click();
  const panel = page.getByRole('region', { name: 'Multiple item drafts' });
  await expect(panel.getByRole('group')).toHaveCount(2);
  await page.reload();
  await panel.getByRole('button', { name: 'Edit · Item 1' }).click();
  await panel.getByRole('button', { name: 'Edit · Item 2' }).click();
  await expect(panel.getByLabel('Title (optional)').first()).toHaveValue('Existing radio');
  await expect(panel.getByLabel('Title (optional)').last()).toHaveValue('Lamp');
  await expect(panel.getByLabel('Price (optional)').last()).toHaveValue('0');
});
