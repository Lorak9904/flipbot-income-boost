// Run against npm run build output. Vite's development server only serves the app shell.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('@playwright/test');
const { createDistServer } = require('./serve-dist.cjs');
const { routes } = require('../src/lib/localized-routes.json');

test('public pages keep their original content when JavaScript arrives', async t => {
  const server = createDistServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const baseURL = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  t.after(() => browser.close());

  for (const language of ['en', 'pl']) {
    const page = await browser.newPage({
      baseURL, locale: 'en-GB', reducedMotion: 'reduce',
      viewport: { width: language === 'pl' ? 360 : 1366, height: 840 },
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(choice => {
      localStorage.setItem('flipit_cookie_consent', choice);
    }, language === 'pl' ? 'accepted' : 'essential');
    let scriptsReady;
    await page.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== baseURL || url.pathname.startsWith('/api/')) return route.abort();
      if (request.resourceType() === 'script') await scriptsReady;
      return route.continue();
    });
    for (const route of Object.values(routes).filter(item => item.indexable)) {
      const path = route[language];
      let release;
      scriptsReady = new Promise(resolve => { release = resolve; });
      await page.goto(path, { waitUntil: 'commit' });
      const heading = page.locator('#root main h1');
      try {
        await heading.waitFor({ state: 'visible' });
        await heading.evaluate(node => { window.initialHeading = node; });
        if (route === routes.home) {
          await page.evaluate(() => window.scrollTo({ top: 350, behavior: 'instant' }));
        }
        if (route === routes.priceChecker) {
          assert.equal(await page.locator('#price-check-condition').isVisible(), false);
          assert.ok((await page.textContent('#price-check-condition')).trim());
          await page.fill('#price-check-query', 'Sony WH-1000XM4');
          await page.press('#price-check-query', 'Enter');
        }
      } finally {
        release();
      }
      await page.waitForSelector('head [data-flipit-seo]', { state: 'attached' });
      assert.deepEqual(errors, [], path);
      if (route === routes.home) assert.equal(await page.evaluate(() => window.scrollY), 350);
      assert.ok(await heading.evaluate(node => window.initialHeading === node), path);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path);
      if (route === routes.priceChecker) {
        assert.equal(await page.inputValue('#price-check-query'), 'Sony WH-1000XM4');
        await page.locator('form button[aria-pressed]').click();
        await page.locator('#price-check-query[inputmode="numeric"]').waitFor();
      }
    }
    await page.close();
  }
});
