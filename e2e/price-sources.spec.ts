import { expect, test, type Page } from '@playwright/test';
import { comparables, completedResult } from './price-check-result';

const allegro = `<article><h2><a href="https://allegro.pl/produkt/tavo?offerId=19027997485&amp;tracking=secret">TAVO AUREN</a></h2>
  <p aria-label="329,90 zł aktualna cena"></p>
  <img src="https://malicious.test/private.jpg" onerror="alert(1)"></article>`;
const amazon = `<div data-component-type="s-search-result" data-asin="B0CHXP4DN5">
  <h2><a href="https://www.amazon.pl/dp/B0CHXP4DN5">iPhone 15</a></h2>
  <span class="a-price"><span class="a-offscreen">3 198,92 zł</span></span></div>`;

async function prepare(page: Page) {
  await page.addInitScript(() => localStorage.setItem('flipit_cookie_consent', 'essential'));
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill({ json: {}, status: 401 }));
}

async function paste(page: Page, selector: string, html: string) {
  await page.locator(selector).evaluate((target, markup) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/html', markup);
    target.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }));
  }, html);
}

test('pasted or saved marketplace results work privately without API searches', async ({ page }) => {
  await prepare(page);
  const unexpected: string[] = [];
  page.on('request', request => {
    if (/malicious\.test|\/api\/price-(?:checks|comparisons)\//.test(request.url())) unexpected.push(request.url());
  });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/price-checker');
  await paste(page, '#price-check-query', allegro);
  const list = page.getByRole('list', { name: 'Comparable offers' });
  await expect(list.getByRole('link')).toHaveAttribute('href', 'https://allegro.pl/produkt/tavo?offerId=19027997485');
  await expect(list).toContainText('329.90');
  await page.getByRole('button', { name: 'Add prices' }).click();
  await page.getByLabel('Import HTML', { exact: true }).setInputFiles({
    name: 'offers.html', mimeType: 'text/html', buffer: Buffer.from(amazon + allegro),
  });
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await expect(list).toContainText('3,198.92');
  await expect(list.getByText('Added from browser')).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('#price-check-query').fill('Different search');
  await expect(list).toHaveCount(0);
  expect(unexpected).toEqual([]);
});

test('a miss on Allegro can still resolve a barcode, without sending digits to the other sites', async ({ page }) => {
  await prepare(page);
  await page.route('**/api/price-checks/', route => route.fulfill({ json: {
    id: 'check-1', sandbox: true, status: 'no_results', stats: {}, sampled_items: [],
    currency: 'PLN', marketplace_id: 'EBAY_PL', listing_sources: ['allegro', 'facebook'],
  } }));
  await page.route('**/api/price-checks/listings/', route => {
    const { gtin, query, source } = route.request().postDataJSON();
    if (gtin) {
      expect(source).toBe('allegro');
      return route.fulfill({ json: { offers: [], fallback_name: 'Sony WH-1000XM4' } });
    }
    expect(query).toBe('Sony WH-1000XM4');
    return route.fulfill({ json: { offers: source === 'facebook' ? [{
      title: 'Sony WH-1000XM4', source: 'Facebook', price: '600.00', currency: 'PLN',
      image_url: '', url: 'https://www.facebook.com/marketplace/item/123456789/', condition: '',
    }] : [] } });
  });
  await page.goto('/pl/wycena-przedmiotu');
  await page.getByRole('button', { name: 'Kod kreskowy', exact: true }).click();
  await page.locator('#price-check-query').fill('4548736112117');
  await page.locator('#price-check-query').press('Enter');
  const results = page.getByRole('list', { name: 'Podobne oferty' });
  await expect(results).toContainText('Sony WH-1000XM4');
  await expect(results).toContainText('Facebook');
  await expect(results).toContainText('500 km');
  await expect(results).toContainText('Możliwe dopasowanie');
});

test('direct shop offers share the eBay list and one unavailable source does not hide them', async ({ page }) => {
  await prepare(page);
  await page.route('**/api/price-checks/', route => {
    expect(route.request().postDataJSON().condition).toBe('');
    return route.fulfill({ json: {
      ...completedResult, marketplace_id: 'EBAY_PL', query: 'Centra Plus CB442', currency: 'PLN', condition: '',
      sampled_items: [{ ...comparables[0], title: 'Centra Plus CB442', currency: 'PLN', price: '249.00' }],
      listing_sources: ['empik', 'motokorzysci', 'akumulatory'],
    } });
  });
  await page.route('**/api/price-checks/listings/', route => {
    const { source, query, condition } = route.request().postDataJSON();
    expect(condition).toBe('ANY');
    expect(query).toBe('Centra Plus CB442');
    if (source === 'empik') return route.fulfill({ status: 503, json: { code: 'unavailable' } });
    const first = source === 'motokorzysci';
    return route.fulfill({ json: { offers: [{
      title: 'Akumulator Centra Plus CB442 44Ah', source: first ? 'MotoKorzyści.pl' : 'Akumulatory Wysyłka',
      price: first ? '254.00' : '339.00', currency: 'PLN', image_url: '', condition: '', retail: true,
      url: first ? 'https://motokorzysci.pl/product-pol-5405-CB442.html' : 'https://akumulatorywysylka.pl/shop/centra/cb442/',
    }] } });
  });
  await page.goto('/pl/wycena-przedmiotu');
  await page.locator('#price-check-query').fill('Centra Plus CB442');
  await page.locator('#price-check-query').press('Enter');
  const results = page.getByRole('list', { name: 'Podobne oferty' });
  await expect(results.getByRole('listitem')).toHaveCount(3);
  await expect(results.getByRole('checkbox')).toHaveCount(1);
  await expect(results).toContainText('eBay');
  await expect(results.getByText('Cena sklepowa')).toHaveCount(2);
  await expect(results.getByRole('link', { name: /MotoKorzyści/ })).toHaveAttribute('href',
    'https://motokorzysci.pl/product-pol-5405-CB442.html');
  await expect(results.getByRole('listitem').filter({ hasText: 'Akumulatory Wysyłka' })).toContainText('339');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(results.getByRole('link', { name: /MotoKorzyści/ })).toBeVisible();
  expect(await results.evaluate(list => list.scrollWidth <= list.clientWidth)).toBe(true);
});

test('direct barcode result stays distinct from name-based matches', async ({ page }) => {
  await prepare(page);
  await page.route('**/api/price-checks/', route => route.fulfill({ json: {
    id: 'check-2', sandbox: true, status: 'no_results', stats: {}, sampled_items: [],
    currency: 'PLN', marketplace_id: 'EBAY_PL', listing_sources: ['sferis', 'olx'],
  } }));
  await page.route('**/api/price-checks/listings/', route => {
    const { gtin, query, source } = route.request().postDataJSON();
    const verified = source === 'sferis';
    if (verified) expect(gtin).toBe('5903719150354');
    else {
      expect(gtin).toBeUndefined();
      expect(query).toBe('Apple iPhone 13 Pro Max 256GB');
    }
    return route.fulfill({ json: { offers: [{
      title: 'Apple iPhone 13 Pro Max 256GB', source: verified ? 'Sferis' : 'OLX', currency: 'PLN',
      image_url: '', price: verified ? '2699.00' : '1600.00', condition: '', barcode_match: verified,
      url: verified ? 'https://www.sferis.pl/iphone-i648314' : 'https://www.olx.pl/d/oferta/iphone-CID1-ID1.html',
    }] } });
  });
  await page.goto('/pl/wycena-przedmiotu');
  await page.getByRole('button', { name: 'Kod kreskowy', exact: true }).click();
  await page.locator('#price-check-query').fill('5903719150354');
  await page.locator('#price-check-query').press('Enter');
  const results = page.getByRole('list', { name: 'Podobne oferty' });
  await expect(results.getByRole('listitem').filter({ hasText: 'Sferis' })).toContainText('Dopasowano po kodzie');
  await expect(results.getByRole('listitem').filter({ hasText: 'OLX' })).toContainText('Możliwe dopasowanie');
});
