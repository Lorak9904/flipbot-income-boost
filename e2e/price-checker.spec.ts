import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';

const comparables = [80, 100, 120, 140, 160].map((price, index) => ({
  provider_item_id: `item-${index + 1}`,
  title: `Comparable phone ${index + 1}`,
  condition: 'Used',
  exclusion_reason: '',
  item_location_country: index === 4 ? 'CA' : 'US',
  price: String(price),
  currency: 'USD',
  shipping_price: index === 0 ? '10' : '',
  shipping_currency: 'USD',
  delivered_price: index === 0 ? '90' : '',
  item_url: `https://example.test/item-${index + 1}`,
  image_url: '',
  marketplace_id: 'EBAY_US',
  seller_username: '',
  buying_options: ['FIXED_PRICE'],
  item_end_date: '',
}));

const completedResult = {
  id: 'check-1',
  provider: 'ebay',
  marketplace_id: 'EBAY_US',
  search_mode: 'keyword',
  query: 'private test query',
  condition: 'USED',
  images: [],
  sampled_items: comparables,
  stats: {},
  currency: 'USD',
  sample_count: comparables.length,
  lowest_price: '80',
  highest_price: '160',
  median_price: '120',
  typical_low_price: '100',
  typical_high_price: '140',
  status: 'completed',
  error_message: '',
};

async function prepare(page: Page) {
  await page.route('**/api/price-checks/listings/', route => route.fulfill({ json: { offers: [] } }));
  await page.route('**/api/price-checks/buybox/', route => route.fulfill({ json: { offers: [] } }));
  await page.addInitScript(() => {
    localStorage.setItem('flipit_cookie_consent', 'essential');
  });
  await page.route('**/api/auth/user/**', (route) =>
    route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }),
  );
  await page.route('**/api/cookies/consent/**', (route) =>
    route.fulfill({ status: 204, body: '' }),
  );
  await page.route('**/api/observability/**', (route) =>
    route.fulfill({ status: 204, body: '' }),
  );
}

async function submitText(page: Page, query = 'iPhone 13 128 GB used') {
  const input = page.getByLabel('What are you pricing?');
  await input.fill(query);
  await input.press('Enter');
}

test('one visible product field supports dropping and removing a photo without uploading it', async ({ page }, info) => {
  await prepare(page);
  const calls: string[] = [];
  await page.route('**/api/price-checks/**', route => {
    calls.push(route.request().url());
    return route.abort();
  });
  await page.goto('/price-checker');
  await expect(page.getByRole('heading', { name: 'What’s it worth?' })).toBeVisible();
  await expect(page.getByText('Compare asking prices for similar items on eBay.')).toHaveCount(0);
  await expect(page.getByLabel('Market', { exact: true })).toBeHidden();
  await expect(page.getByText('Compare your own prices and view history')).toBeHidden();
  await expect(page.getByText('How does the price checker work?')).toBeHidden();
  const input = page.getByLabel('What are you pricing?');
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: width > 400 ? 900 : 800 });
    await expect(input).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Check prices' })).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Barcode', exact: true })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('search-' + width + '.png') });
  }
  await input.fill('Desk lamp');
  const dataTransfer = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(new File(['photo'], 'lamp.jpg', { type: 'image/jpeg' }));
    return data;
  });
  await input.dispatchEvent('drop', { dataTransfer });
  await expect(page.getByText('lamp.jpg')).toBeVisible();
  await expect(page.getByText(/Your photo goes to eBay United States/)).toBeVisible();
  await page.getByRole('button', { name: 'Remove photo' }).click();
  await expect(input).toHaveValue('Desk lamp');
  expect(calls).toEqual([]);
});

test('camera reads an EAN locally without a native detector and stops before submitting', async ({ page }) => {
  await prepare(page);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'BarcodeDetector', { value: undefined });
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 240;
      const context = canvas.getContext('2d')!;
      const stream = canvas.captureStream(12);
      Object.assign(window, { testStream: stream });
      context.fillStyle = 'white';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = 'black';
      // EAN-13 4006381333931 with its two quiet zones.
      const bars = '101 0001101 0100111 0101111 0111101 0001001 0110011 01010 1000010 1000010 1000010 1110100 1000010 1100110 101';
      bars.replaceAll(' ', '').split('').forEach((value, i) => {
        if (value === '1') context.fillRect(48 + i * 4, 28, 4, 184);
      });
      return stream;
    } } });
  });
  const calls: string[] = [];
  await page.route('**/api/price-checks/**', route => { calls.push(route.request().url()); return route.abort(); });
  await page.goto('/price-checker');
  await page.getByRole('button', { name: 'Barcode', exact: true }).click();
  await page.getByRole('button', { name: 'Scan with camera' }).click();
  await expect(page.getByLabel('Barcode number')).toHaveValue('4006381333931', { timeout: 12000 });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.evaluate(() => (window as Window & { testStream?: MediaStream }).testStream.active)).toBe(false);
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await page.getByRole('button', { name: 'Photo', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Take a photo' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Take a photo' }).click();
  await expect(page.getByRole('button', { name: 'Remove photo' })).toBeVisible();
  expect(await page.evaluate(() => (window as Window & { testStream?: MediaStream }).testStream.active)).toBe(false);
  expect(calls).toEqual([]);
});

test('denied camera access leaves photo import and manual barcode entry available', async ({ page }) => {
  await prepare(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => {
      throw new DOMException('Denied', 'NotAllowedError');
    } } });
  });
  await page.goto('/price-checker');
  await page.getByRole('button', { name: 'Barcode', exact: true }).click();
  await page.getByRole('button', { name: 'Scan with camera' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/Camera unavailable/)).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Read barcode from photo' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await page.getByLabel('Barcode number').fill('4006381333931');
});

test('extracts only selected offer prices locally and ignores links, shipping and quantities', async ({ page }) => {
  await prepare(page);
  const calls: string[] = [];
  await page.route('**/api/price-checks/**', route => { calls.push(route.request().url()); return route.abort(); });
  await page.goto('/price-checker#compare-prices');
  await page.getByLabel('Source for pasted prices').selectOption('OLX');
  const notes = page.locator('#compare-rows');
  await notes.evaluate(element => {
    const data = new DataTransfer();
    data.setData('text/plain', 'Phone 128GB\n1 250,00 zł\nshipping 5 EUR\nhttps://example.test/\n900 zł do negocjacji\n870 PLN');
    element.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data }));
  });
  await expect(notes).toHaveValue('OLX 1250.00 PLN\nOLX 900.00 PLN\nOLX 870.00 PLN');
  await expect(page.getByText('OLX · PLN (3)')).toBeVisible();
  expect(calls).toEqual([]);
});

test('one list interleaves marketplace prices and preserves the live estimate and filters', async ({ page }, info) => {
  await prepare(page);
  const calls: string[] = [];
  await page.route('**/api/price-checks/**', route => {
    calls.push(route.request().url());
    return route.fulfill({ json: completedResult });
  });
  await page.goto('/price-checker');
  await submitText(page, 'iPhone 13');
  await page.getByRole('button', { name: 'Add prices' }).click();
  await page.locator('#compare-rows').fill('OLX 990 PLN\nOLX 880 PLN\nAllegro 1100 PLN\nAmazon 300 USD');
  await page.getByRole('button', { name: 'Show in results' }).click();
  const list = page.getByRole('list', { name: 'Comparable offers' });
  await expect(list).toBeInViewport();
  const rows = list.getByRole('listitem');
  await expect(rows).toHaveCount(6);
  await expect(rows.nth(0)).toContainText('eBay');
  await expect(rows.nth(1)).toContainText('OLX');
  await expect(rows.nth(1)).toContainText('990.00');
  await expect(rows.nth(2)).toContainText('Allegro');
  await expect(rows.nth(3)).toContainText('Amazon');
  await expect(rows.nth(3)).toContainText('$300.00');
  await expect(rows.nth(3)).toContainText('Added by you');
  await expect(page.getByText('$100 – $140')).toBeVisible();
  await expect(page.getByText(/Listings used: 5/)).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath('offers-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await list.evaluate(node => node.parentElement.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: info.outputPath('offers-mobile.png') });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: /Show more listings/ }).click();
  await expect(rows).toHaveCount(9);
  await page.getByRole('switch', { name: 'Located in US only' }).click();
  await expect(list.getByText('OLX')).toHaveCount(0);
  await page.getByRole('switch', { name: 'Located in US only' }).click();
  await expect(list.getByText('OLX')).toHaveCount(2);
  await page.getByRole('button', { name: 'Remove added prices' }).click();
  await expect(rows).toHaveCount(5);
  expect(calls).toHaveLength(1);
});

test('guest price notes stay local and never mix sources or currencies on Polish mobile', async ({ page }) => {
  await prepare(page);
  const calls: string[] = [];
  await page.route('**/api/price-checks/**', route => {
    calls.push(route.request().url());
    return route.abort();
  });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/pl/wycena-przedmiotu');
  await page.getByText('Poradnik wyceny i narzędzia').click();
  await page.getByText('Porównaj własne ceny i sprawdź historię').click();
  const field = page.locator('#compare-rows');
  await field.fill('OLX 12,50 PLN\nOLX 18 PLN\nOLX 25 PLN\nVinted 100 PLN\nOLX 600 EUR');
  await expect(page.getByText('OLX · PLN (3)')).toBeVisible();
  await expect(page.getByText('OLX · EUR (1)')).toBeVisible();
  await expect(page.getByText('Vinted · PLN (1)')).toBeVisible();
  await expect(page.getByText(/^Mediana 18,00/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Zapisz porównanie' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await field.fill('OLX 1 PLN\nhttps://example.com 100 EUR');
  await expect(page.getByRole('alert')).toContainText('Bez linków');
  await expect(page.getByText('OLX · PLN (3)')).toHaveCount(0);
  expect(calls).toEqual([]);
});

test('signed-in seller explicitly saves, reopens and deletes a comparison and can view Allegro months', async ({ page }) => {
  await prepare(page);
  const user = { id: 'price-qa', email: 'seller@example.org', name: 'Seller', language: 'en', provider: 'email' };
  await page.addInitScript(account => {
    localStorage.setItem('flipit_user', JSON.stringify(account));
    localStorage.setItem('flipit_token', 'header.' + btoa(JSON.stringify({ sub: account.id, exp: Date.now() / 1000 + 3000 })) + '.test');
  }, user);
  await page.route('**/api/auth/user/**', route => route.fulfill({ json: user }));
  await page.route('**/api/user/profile/**', route => route.fulfill({ json: user }));
  const actions: string[] = [];
  const saved = { id: 'test-id', created_at: '2026-01-03T11:00:00Z', label: 'Camera 35mm', condition: 'USED',
    observations: [{ source: 'Shop', price: '125.00', currency: 'GBP' }] };
  const history = [saved];
  await page.route('**/api/price-checks/comparisons/**', route => {
    const method = route.request().method();
    actions.push(method);
    if (method === 'POST') {
      expect(route.request().postDataJSON()).toEqual({ label: saved.label, condition: saved.condition, observations: saved.observations });
      return route.fulfill({ status: 201, json: saved });
    }
    if (method === 'GET') return route.fulfill({ json: { results: history, next: null } });
    history.splice(0, 1);
    return route.fulfill({ status: 204 });
  });
  await page.route('**/api/price-checks/', route => route.fulfill({ json: completedResult }));
  await page.route('**/api/price-checks/sales/', route => route.fulfill({ json: {
    orders_checked: 4, excluded_lines: 1, groups: [{ currency: 'PLN', median: '123', count: 3,
      latest_purchase: '2026-01-25', months: [{ month: '2026-01', count: 2, median: '123' }, { month: '2025-12', count: 1, median: '135' }] }],
  } }));
  await page.goto('/price-checker#compare-prices');
  await expect(page.getByRole('button', { name: 'Saved comparisons' })).toBeVisible();
  await page.locator('#compare-rows').fill('Shop 125 GBP');
  await page.locator('#comparison-name').fill(saved.label);
  expect(actions).toEqual([]);
  await page.getByRole('button', { name: 'Save comparison', exact: true }).click();
  await expect(page.getByText('Comparison saved to your account.')).toBeVisible();
  await page.getByRole('button', { name: 'Saved comparisons' }).click();
  await expect(page.getByRole('heading', { name: saved.label })).toBeVisible();
  history.push(
    { ...saved, id: 'new-camera', condition: 'NEW', observations: [{ source: 'Amazon', price: '200', currency: 'GBP' }] },
    { ...saved, id: 'another-model', label: 'Camera 35mm Pro', observations: [{ source: 'OLX', price: '120', currency: 'GBP' }] },
  );
  await submitText(page, 'camera 35mm');
  const offers = page.getByRole('list', { name: 'Comparable offers' });
  await expect(offers.getByText('Shop', { exact: true })).toBeVisible();
  await expect(offers.getByText(/Saved by you/)).toBeVisible();
  await expect(offers.getByText(/Amazon|OLX/)).toHaveCount(0);
  await expect(offers.getByRole('listitem')).toHaveCount(6);
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm deletion' }).click();
  await expect(page.getByText('No saved comparisons yet.')).toBeVisible();
  await expect(offers.getByRole('listitem')).toHaveCount(5);
  expect(actions).toEqual(['POST', 'GET', 'GET', 'DELETE']);
  await submitText(page);
  await expect(offers.getByText('Shop', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Check my sales' }).click();
  await expect(page.getByText(/Orders checked.*4/)).toBeVisible();
  await expect(page.getByRole('table').getByText(/Dec.*2025/)).toBeVisible();
});

test('barcode photo stays local and requires review before search', async ({ page }) => {
  await prepare(page);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'BarcodeDetector', { value: class {
      async detect(file: File) {
        return file.name === 'label.jpg' ? [{ format: 'upc_a', rawValue: '036000291452' }] : [];
      }
    } });
  });
  const requests: string[] = [];
  await page.route('**/api/price-checks/**', route => {
    requests.push(route.request().url());
    return route.abort();
  });
  await page.goto('/price-checker');
  await page.getByRole('button', { name: 'Barcode' }).click();
  const input = page.getByLabel('Read barcode from photo');
  const photo = { name: 'label.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('mock') };
  await input.setInputFiles(photo);
  await expect(page.getByLabel('Barcode number')).toHaveValue('036000291452');
  await input.setInputFiles({ ...photo, name: 'unreadable.jpg' });
  await expect(page.getByRole('alert')).toContainText('enter the number');
  await expect(page.getByLabel('Barcode number')).toHaveValue('');
  expect(requests).toEqual([]);
});

test('text search prevents duplicate requests, leads with range and updates eligible counts', async ({ page }) => {
  await prepare(page);
  let requestCount = 0;
  await page.route(/\/api\/price-checks\/$/, async (route) => {
    requestCount += 1;
    expect(route.request().postDataJSON()).toMatchObject({ search_mode: 'keyword', condition: 'USED', limit: 60 });
    await new Promise((resolve) => setTimeout(resolve, 750));
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(completedResult) });
  });

  await page.goto('/price-checker');
  const input = page.getByLabel('What are you pricing?');
  await input.fill('iPhone 13');
  await expect.poll(() => requestCount).toBe(0);
  await Promise.all([input.press('Enter'), input.press('Enter')]);

  const median = page.getByText('Median asking price', { exact: true });
  const range = page.getByText('Typical asking range', { exact: true });
  await expect(median).toBeVisible();
  await expect(range).toBeVisible();
  expect((await median.boundingBox())!.y).toBeGreaterThan((await range.boundingBox())!.y);
  await expect(page.getByText('$100 – $140')).toBeVisible();
  await expect(page.getByText(/Located in US: 4/)).toBeVisible();
  await expect(page.getByText(/Fewer than three confirmed sellers/)).toBeVisible();
  await expect(page.getByText('eBay United States · USD · Listings used: 5')).toBeVisible();
  expect(requestCount).toBe(1);

  await expect(page.getByText('Canada (CA)', { exact: false })).toBeVisible();
  await page.getByRole('switch', { name: 'Located in US only' }).click();
  await expect(page.getByText('Comparable phone 5')).toHaveCount(0);
  await expect(page.getByText('Fewer than 5 usable listings', { exact: false })).toBeVisible();
  await page.getByRole('switch', { name: 'Located in US only' }).click();
  await expect(range).toBeVisible();
  await page.getByRole('switch', { name: 'Include delivery' }).click();
  await expect(page.getByText(/Listings used: 1/)).toBeVisible();
  await expect(page.getByText('$90.00')).toBeVisible();
  await expect(page.getByText(/Known delivery costs for 1 of 5/)).toBeVisible();
  await expect(median).toHaveCount(0);
  await page.getByRole('switch', { name: 'Include delivery' }).click();
  await page.getByLabel('Use in estimate').last().click();
  await expect(range).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Set a listing price' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Reset selection' }).click();
  await expect(range).toBeVisible();
  await input.fill('Another phone');
  await expect(range).toHaveCount(0);
  await expect(page.getByText('Compare on other sites')).toHaveCount(0);
});

test('Polish photo search preserves Poland, explains AI and allows refinement after retry', async ({ page }) => {
  await prepare(page);
  let createCount = 0;
  let payload: Record<string, unknown> | undefined;
  await page.route('**/api/price-checks/images/presign/', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        url: 'http://127.0.0.1:4173/mock-price-upload',
        key: 'price-checks/test/photo.png',
        public_url: 'https://images.example.test/photo.png',
        content_type: 'image/png',
        size: 68,
      }),
    }),
  );
  await page.route('**/mock-price-upload', (route) => route.fulfill({ status: 200, body: '' }));
  await page.route(/\/api\/price-checks\/$/, async (route) => {
    createCount += 1;
    payload = route.request().postDataJSON();
    if (createCount === 1) {
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({
          detail: 'provider details must stay hidden', search_mode: 'image', marketplace_id: 'EBAY_PL', query: 'Telefon 128 GB',
        }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ...completedResult,
        marketplace_id: 'EBAY_PL',
        search_mode: 'image',
        query: 'Telefon 128 GB',
        currency: 'PLN',
        sampled_items: comparables.map((item) => ({ ...item, marketplace_id: 'EBAY_PL', currency: 'PLN' })),
      }),
    });
  });

  await page.goto('/pl/wycena-przedmiotu');
  await page.getByRole('button', { name: 'Zdjęcie' }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('menuitem', { name: 'Wybierz zdjęcie' }).click();
  const photo = {
    name: 'phone.png',
    mimeType: 'image/png',
    buffer: Buffer.from('89504e470d0a1a0a', 'hex'),
  };
  await (await chooser).setFiles(photo);
  await expect(page.getByText(/Model AI Gemini rozpozna przedmiot.*wyszuka oferty po nazwie/)).toBeVisible();
  expect(createCount).toBe(0);
  const check = page.getByRole('button', { name: 'Sprawdź ceny', exact: true });
  await check.click();

  await expect(page.getByRole('alert')).toContainText('Dane cenowe eBay są chwilowo niedostępne');
  await expect(page.getByRole('alert')).not.toContainText('provider details');
  await page.getByText('Porównaj na innych stronach').click();
  await expect(page.getByRole('link', { name: 'OLX', exact: true })).toHaveAttribute('href', 'https://www.olx.pl/oferty/q-Telefon-128-GB/');
  await check.click();

  await expect(page.getByText('Typowy zakres cen ofertowych')).toBeVisible();
  expect(createCount).toBe(2);
  expect(payload).toMatchObject({ search_mode: 'image', marketplace_id: 'EBAY_PL' });
  expect((payload?.images as unknown[]).length).toBe(1);
  await page.getByText('Porównaj na innych stronach').click();
  await expect(page.getByRole('link', { name: 'OLX', exact: true })).toHaveAttribute('href', 'https://www.olx.pl/oferty/q-Telefon-128-GB/');

  await page.getByRole('button', { name: 'Popraw opis' }).click();
  await expect(page.getByLabel('Co chcesz wycenić?')).toHaveValue('Telefon 128 GB');
  await expect(page.getByText('Typowy zakres cen ofertowych')).toHaveCount(0);
  await page.getByLabel('Co chcesz wycenić?').fill('używany telefon');
  await page.getByLabel('Co chcesz wycenić?').press('Enter');
  await expect.poll(() => payload).toMatchObject({ marketplace_id: 'EBAY_PL', search_mode: 'keyword', query: 'używany telefon' });
});

test('safe localized errors preserve input and the client stops a stalled request', async ({ page }) => {
  test.setTimeout(20_000);
  await prepare(page);
  await page.clock.install();
  let responseMode: 'rate_limited' | 'stalled' = 'rate_limited';
  await page.route(/\/api\/price-checks\/$/, async (route) => {
    if (responseMode === 'rate_limited') {
      await route.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify({ detail: 'provider-specific details must not be displayed' }),
      });
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 15_000));
  });

  await page.goto('/price-checker');
  await submitText(page, 'Keep this private description');
  await expect(page.getByRole('alert')).toContainText('Too many price checks were requested');
  await expect(page.getByRole('alert')).not.toContainText('provider-specific');
  await expect(page.getByLabel('What are you pricing?')).toHaveValue('Keep this private description');

  responseMode = 'stalled';
  await page.getByLabel('What are you pricing?').press('Enter');
  await page.clock.fastForward(10_100);
  await expect(page.getByRole('alert')).toContainText('took too long to respond');
  await expect(page.getByLabel('What are you pricing?')).toHaveValue('Keep this private description');
});

test('mobile flow has no overflow or critical accessibility violations', async ({ page }, testInfo) => {
  await prepare(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(/\/api\/price-checks\/$/, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(completedResult) }),
  );

  await page.goto('/price-checker');
  await submitText(page);
  await expect(page.getByText('Typical asking range')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: testInfo.outputPath('price-check-mobile.png') });

  const results = await new AxeBuilder({ page }).include('main').disableRules(['color-contrast']).analyze();
  expect(results.violations.filter((violation) => violation.impact === 'critical')).toEqual([]);
});

test('English page maps an en-PL browser region to eBay Poland and PLN', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'en-PL' });
  const page = await context.newPage();
  await prepare(page);
  let payload: Record<string, unknown> | undefined;
  await page.route(/\/api\/price-checks\/$/, async (route) => {
    payload = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ...completedResult,
        marketplace_id: 'EBAY_PL',
        currency: 'PLN',
        sampled_items: comparables.map((item) => ({ ...item, marketplace_id: 'EBAY_PL', currency: 'PLN' })),
      }),
    });
  });

  await page.goto('/price-checker');
  await submitText(page);
  await expect(page.getByText('Typical asking range')).toBeVisible();
  expect(payload).toMatchObject({ marketplace_id: 'EBAY_PL', search_mode: 'keyword' });
  await context.close();
});

test('barcode validates checksum, preserves leading zeros and clears stale results on filter edits', async ({ page }) => {
  await prepare(page);
  const payloads: Record<string, unknown>[] = [];
  await page.route(/\/api\/price-checks\/$/, async route => {
    payloads.push(route.request().postDataJSON());
    await route.fulfill({ json: { ...completedResult, search_mode: 'gtin', query: '' } });
  });
  await page.goto('/price-checker');
  await page.getByRole('button', { name: 'Barcode' }).click();
  const input = page.getByLabel('Barcode number');
  await input.fill('036000291453');
  await input.press('Enter');
  await expect(page.getByRole('alert')).toContainText('last digit');
  expect(payloads).toHaveLength(0);
  await input.fill('0 36000-29145 2');
  await input.press('Enter');
  const range = page.getByText('Typical asking range');
  await expect(range).toBeVisible();
  expect(payloads[0]).toMatchObject({ search_mode: 'gtin', gtin: '036000291452', condition: 'USED' });
  expect(payloads[0]).not.toHaveProperty('query');
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await page.getByLabel('Condition', { exact: true }).click();
  await page.getByRole('option', { name: 'New', exact: true }).click();
  await expect(range).toHaveCount(0);
  await input.press('Enter');
  await expect(range).toBeVisible();
  expect(payloads[1]).toMatchObject({ condition: 'NEW' });
  await page.getByLabel('Market', { exact: true }).click();
  await page.getByRole('option', { name: /Poland/ }).click();
  await expect(range).toHaveCount(0);
});

test('excluded items remain reviewable even when every offer was rejected', async ({ page }) => {
  await prepare(page);
  const sampled_items = comparables.map((item, index) => ({ ...item, exclusion_reason: index ? 'model' : 'duplicate' }));
  await page.route(/\/api\/price-checks\/$/, route =>
    route.fulfill({ json: { ...completedResult, status: 'no_results', sampled_items, sample_count: 0 } }));
  await page.goto('/price-checker');
  await submitText(page);
  await expect(page.getByText(/Listings used: 0/)).toBeVisible();
  await expect(page.getByText('Duplicate listing')).toBeVisible();
  await expect(page.getByLabel('Use in estimate').first()).toBeDisabled();
  await page.getByLabel('Use in estimate').last().click();
  await expect(page.getByText(/Listings used: 1/)).toBeVisible();
  await expect(page.getByText('Median asking price')).toHaveCount(0);
});

test('only known delivery totals count and corrected matches update the estimate', async ({ page }) => {
  await prepare(page);
  const sampled_items = comparables.map(item => ({
    ...item, seller_username: 'shop', shipping_price: '5', delivered_price: String(Number(item.price) + 5),
  }));
  sampled_items.push(
    { ...comparables[1], provider_item_id: 'other', title: 'Unknown delivery', price: '200', seller_username: 'second' },
    { ...comparables[2], provider_item_id: 'low', title: 'Low offer', price: '40' },
    { ...comparables[1], provider_item_id: 'variant', title: 'Other phone', price: '900', exclusion_reason: 'variant' },
  );
  await page.route(/\/api\/price-checks\/$/, route => route.fulfill({ json: { ...completedResult, sampled_items } }));
  await page.goto('/price-checker');
  await submitText(page);
  await expect(page.getByText(/Listings used: 7 · Known sellers: 2/)).toBeVisible();
  await expect(page.getByText('$90 – $150')).toBeVisible();
  await page.getByRole('button', { name: /Show more listings/ }).click();
  await expect(page.getByText('Low offer')).toBeVisible();
  await page.getByText(/Excluded by FlipIt/).click();
  await expect(page.getByText('Different variant', { exact: true })).toBeVisible();
  await page.getByLabel('Use in estimate · Other phone').click();
  await expect(page.getByText('$95 – $170')).toBeVisible();
  await page.getByRole('switch', { name: 'Include delivery' }).click();
  await expect(page.getByText(/Listings used: 5 · Known sellers: 1/)).toBeVisible();
  await expect(page.getByText('$105 – $145')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Set a listing price' })).toHaveCount(0);
});

test('guest chooses a price and reaches sign-up with only an opaque draft reference', async ({ page }, testInfo) => {
  await prepare(page);
  await page.route(/\/api\/price-checks\/$/, route => route.fulfill({ json: completedResult }));
  await page.goto('/price-checker');
  await submitText(page, completedResult.query);
  await expect(page.getByText('Typical asking range')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('price-check-desktop.png') });
  await page.getByRole('button', { name: 'Set a listing price' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Title (optional)')).toHaveValue(completedResult.query);
  const submit = dialog.getByRole('button', { name: 'Use price in new draft' });
  await expect(submit).toBeDisabled();
  await dialog.getByRole('button', { name: /Use median asking price/ }).click();
  await expect(dialog.getByLabel('Your price')).toHaveValue('120.00');
  await dialog.getByLabel('Your price').fill('119.50');
  await submit.click();
  await expect(page).toHaveURL(/\/login\?register=1&returnTo=/);
  const returnTo = new URL(page.url()).searchParams.get('returnTo');
  expect(returnTo).toMatch(/^\/add-item\?priceCheck=[0-9a-f-]{36}$/);
  await expect(page.locator('#register-name')).toBeVisible();
});

test('BUY.BOX references share the eBay list and keep barcode fallback out of the estimate', async ({ page }, info) => {
  await prepare(page);
  const requests: Record<string, string>[] = [];
  const offer = {
    source: 'Empik', price: '412.99', title: 'TAVO AUREN', currency: 'PLN',
    url: 'https://go.buybox.click/spaceclick_123_45', image_url: 'https://a.allegroimg.com/original/a',
  };
  await page.route(offer.image_url, route => route.fulfill({ contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="16" r="14"/></svg>' }));
  await page.route('**/api/price-checks/', route => {
    const body = route.request().postDataJSON();
    const items = body.gtin ? comparables.map((item, index) => ({
      ...item, title: `TAVO AUREN 9 L ${index + 1}`, currency: 'PLN', marketplace_id: 'EBAY_PL', item_location_country: 'PL',
    })) : [];
    return route.fulfill({ json: { ...completedResult, ...body, currency: 'PLN', sampled_items: items } });
  });
  await page.route('**/api/price-checks/buybox/', route => {
    const body = route.request().postDataJSON();
    requests.push(body);
    if (requests.length === 3) return route.fulfill({ status: 503, json: { code: 'unavailable' } });
    return route.fulfill({ json: { matched_by: body.gtin ? 'gtin' : 'name', offers: [offer] } });
  });
  await page.goto('/pl/wycena-przedmiotu');
  const input = page.locator('#price-check-query');
  await input.fill('TAVO AUREN');
  await input.press('Enter');
  const list = page.getByRole('list', { name: 'Podobne oferty' });
  await expect(list).toContainText('Możliwe dopasowanie · Sprawdź model');
  await expect(page.getByText('Nie znaleźliśmy pasujących ofert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Kod kreskowy', exact: true }).click();
  await expect(page.getByLabel(/Nazwa w razie braku/)).toHaveValue('TAVO AUREN');
  await input.fill('5905817993253');
  await input.press('Enter');
  await expect(list).toContainText('Dopasowano po kodzie');
  expect(requests).toEqual([{ name: 'TAVO AUREN' }, { gtin: '5905817993253', name: 'TAVO AUREN' }]);
  await expect(list).toHaveCount(1);
  await expect(list.getByRole('listitem')).toHaveCount(6);
  await expect(list.getByRole('checkbox')).toHaveCount(5);
  await expect(list).toContainText('eBay');
  const shop = list.getByRole('listitem').filter({ hasText: 'Empik' });
  await expect(shop).toContainText('412,99');
  await expect(shop.getByRole('link')).toHaveAttribute('href', offer.url);
  await expect(shop.locator('img')).toHaveAttribute('src', offer.image_url);
  await expect(shop).toContainText('Link afiliacyjny');
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 860 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await list.screenshot({ path: info.outputPath('buybox-' + width + '.png') });
  }
  await input.press('Enter');
  await expect(page.getByText('Niektóre ceny sklepowe są niedostępne.')).toBeVisible();
  await expect(list).toContainText('eBay');
  await expect(list).not.toContainText('Empik');
});

test('marketplace cards arrive independently and stay out of the estimate when a shop fails', async ({ page }, info) => {
  await prepare(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.route('**/api/price-checks/', route => route.fulfill({ json: { ...completedResult, sandbox: true,
    listing_sources: ['olx', 'allegro', 'empik', 'amazon', 'ebay'], } }));
  await page.route('**/api/price-checks/buybox/', route => route.fulfill({ status: 503, json: {} }));
  const requests: string[] = [];
  let release!: () => void;
  const slowSite = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/price-checks/listings/', async route => {
    const { source, query, marketplace_id, condition } = route.request().postDataJSON();
    expect(marketplace_id).toBe('EBAY_PL');
    expect(condition).toBe('USED');
    requests.push(source);
    if (source === 'amazon') return route.fulfill({ status: 503, json: {} });
    if (source === 'empik') await slowSite;
    const offer = {
      source: source === 'olx' ? 'OLX' : source, title: query + ' – ' + source,
      currency: 'PLN', price: '1250.00', condition: source === 'olx' ? 'Używane' : '',
      url: 'https://www.' + source + '.pl/d/oferta/phone', image_url: '/favicon.ico',
    };
    return route.fulfill({ json: { offers: [offer] } });
  });
  await page.goto('/pl/wycena-przedmiotu');
  const input = page.locator('#price-check-query');
  await input.fill('iPhone 15');
  await input.press('Enter');
  const list = page.getByRole('list', { name: 'Podobne oferty' });
  await expect(list.getByRole('listitem')).toHaveCount(3);
  await expect(list.getByRole('link', { name: /iPhone 15 – olx/ })).toHaveAttribute('href', 'https://www.olx.pl/d/oferta/phone');
  await expect(list.locator('img').first()).toHaveAttribute('src', '/favicon.ico');
  await expect(list).toContainText('Używane');
  await expect(list).toContainText('1250,00');
  await expect(list).not.toContainText('Link afiliacyjny');
  await expect(list).not.toContainText('Comparable phone');
  await expect(list.getByRole('checkbox')).toHaveCount(0);
  expect(requests.sort()).toEqual(['allegro', 'amazon', 'ebay', 'empik', 'olx']);
  await expect(page.getByText('Typowy zakres cen ofertowych')).toHaveCount(0);
  await expect(page.getByText('Nie znaleźliśmy pasujących ofert')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await list.screenshot({ path: info.outputPath('marketplace-cards.png') });
  await input.fill('Samsung');
  await expect(list).toHaveCount(0);
  release();
  await input.press('Enter');
  await expect(list.getByRole('listitem')).toHaveCount(4);
  await expect(list).not.toContainText('iPhone');
  await expect(list).toContainText('Samsung – empik');
});

test('barcode goes only to Allegro and other sites get the catalog name as a possible match', async ({ page }) => {
  await prepare(page);
  await page.route('**/api/price-checks/', route => route.fulfill({ json: {
    ...completedResult, sandbox: true, listing_sources: ['olx', 'allegro', 'empik', 'amazon', 'ebay'],
  } }));
  await page.route('**/api/price-checks/buybox/', route => route.fulfill({ status: 503, json: {} }));
  const requests: string[] = [];
  await page.route('**/api/price-checks/listings/', route => {
    const { source, gtin, query } = route.request().postDataJSON();
    requests.push(source);
    if (source === 'allegro') {
      expect(gtin).toBe('4548736112117');
      expect(query).toBeUndefined();
      return route.fulfill({ json: { offers: [{
        title: 'Słuchawki bezprzewodowe nauszne Sony WH-1000XM4 ANC BT', source: 'Allegro', price: '999.00', currency: 'PLN',
        image_url: '', url: 'https://allegro.pl/oferta/123', possible_match: true, sponsored: true,
      }] } });
    }
    expect(gtin).toBeUndefined();
    expect(query).toBe('Sony WH-1000XM4');
    return route.fulfill({ json: { offers: source === 'olx' ? [{
      title: 'Słuchawki Sony WH-1000XM4', source: 'OLX', price: '549.00', currency: 'PLN',
      image_url: '', url: 'https://www.olx.pl/d/oferta/sony.html',
    }] : [] } });
  });
  await page.goto('/pl/wycena-przedmiotu');
  const input = page.locator('#price-check-query');
  await input.fill('4548736112117');
  await input.press('Enter');
  const list = page.getByRole('list', { name: 'Podobne oferty' });
  await expect(list.getByRole('link', { name: /Allegro/ })).toHaveAttribute('rel', /sponsored/);
  await expect(list).toContainText('Sponsorowane na Allegro');
  await expect(list.getByRole('link', { name: /OLX/ })).toContainText('Sony WH-1000XM4');
  await expect(list.getByText(/Możliwe dopasowanie/)).toHaveCount(2);
  expect(requests[0]).toBe('allegro');
  await expect.poll(() => requests.slice(1).sort()).toEqual(['amazon', 'ebay', 'empik', 'olx']);
});

test('sandbox prices cannot contribute to an estimate or hide live shop results', async ({ page }) => {
  await prepare(page);
  await page.route('**/api/price-checks/', route => route.fulfill({ json: { ...completedResult, sandbox: true } }));
  await page.goto('/pl/wycena-przedmiotu');
  const query = page.locator('#price-check-query');
  await query.fill('Sony WH-1000XM4');
  await query.press('Enter');
  await expect(page.getByText(/Pomijamy testowe ceny/)).toBeVisible();
  await expect(page.getByText(/Comparable phone/)).toHaveCount(0);
  await expect(page.getByText('Typowy zakres cen ofertowych')).toHaveCount(0);
  await page.route('**/api/price-checks/buybox/', route => route.fulfill({ json: {
    matched_by: 'name', offers: [{ source: 'Allegro', title: 'Sony WH1000XM4', price: '1399.00',
      currency: 'PLN', url: 'https://go.buybox.click/spaceclick_123_45', image_url: '' }],
  } }));
  await query.press('Enter');
  await expect(page.getByText('Sony WH1000XM4', { exact: false })).toBeVisible();
  await expect(page.getByText(/Pomijamy testowe ceny/)).toHaveCount(0);
  await expect(page.getByText(/Comparable phone/)).toHaveCount(0);
});

test('Polish external comparisons stay available without an eBay sample', async ({ page }) => {
  await prepare(page);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.route(/\/api\/price-checks\/$/, route =>
    route.fulfill({ json: { ...completedResult, status: 'no_results', sampled_items: [], sample_count: 0 } }));
  await page.goto('/pl/wycena-przedmiotu');
  const input = page.getByLabel('Co chcesz wycenić?');
  await page.evaluate(() => document.fonts.ready);
  const photo = await page.getByRole('button', { name: 'Zdjęcie', exact: true }).evaluate(node => node.getBoundingClientRect().y);
  const filters = await page.getByRole('button', { name: 'Filtry' }).evaluate(node => node.getBoundingClientRect().y);
  expect(filters).toBe(photo);
  await input.fill('Słuchawki A&B');
  await input.press('Enter');
  await expect(page.getByText('Nie znaleźliśmy pasujących ofert')).toBeVisible();
  await page.getByText('Porównaj na innych stronach').click();
  await expect(page.getByRole('link', { name: 'Allegro', exact: true })).toHaveAttribute(
    'href', 'https://allegro.pl/listing?string=' + encodeURIComponent('Słuchawki A&B'),
  );
  await expect(page.getByRole('link', { name: 'OLX', exact: true })).toHaveAttribute(
    'href', 'https://www.olx.pl/oferty/q-' + encodeURIComponent('Słuchawki-A-B') + '/',
  );
  await expect(page.getByRole('link', { name: 'Amazon', exact: true })).toHaveAttribute(
    'href', 'https://www.amazon.pl/s?k=' + encodeURIComponent('Słuchawki A&B'),
  );
  await page.getByRole('link', { name: 'Porównaj skopiowane ceny' }).click();
  await expect(page.locator('#compare-rows')).toBeInViewport();
  await page.locator('#compare-rows').fill('OLX 90 PLN\nVinted 80 PLN');
  await page.getByRole('button', { name: 'Pokaż w wynikach' }).click();
  const offers = page.getByRole('list', { name: 'Podobne oferty' });
  await expect(offers.getByRole('listitem')).toHaveCount(2);
  await expect(offers.getByText('OLX')).toBeVisible();
  await expect(page.getByText('Nie znaleźliśmy pasujących ofert')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  await input.fill('Inny model');
  await expect(offers).toHaveCount(0);
});
