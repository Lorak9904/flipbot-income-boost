const { join } = require('node:path');
const { chromium } = require('@playwright/test');

// Use Chromium's actual inert HTML parser. No browser profile or external requests.
module.exports = async function offerReader(t, site, method) {
  const { build } = await import('vite');
  const [{ output }] = await build({
    configFile: false, logLevel: 'silent',
    build: { write: false, lib: {
      entry: join(__dirname, '../src/lib/' + site + '-offers.ts'), name: 'reader', formats: ['iife'],
    } },
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({ offline: true });
  const page = await context.newPage();
  const requests = [];
  page.on('request', request => requests.push(request.url()));
  await page.addScriptTag({ content: output[0].code });
  const parse = html => page.evaluate(([fragment, name]) => {
    const template = document.createElement('template');
    template.innerHTML = fragment;
    return window.reader[name](template.content);
  }, [html, method]);
  return { context, page, requests, parse };
};
