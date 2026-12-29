const assert = require('node:assert/strict');
const { test } = require('node:test');
const offerReader = require('./offer-reader.cjs');

const path = '/d/oferta/test-hairdryer-CID99-IDabc123.html';
const url = 'https://www.olx.pl' + path;
const image = 'https://ireland.apollo.olxcdn.com:443/v1/files/test/image;s=320x240';
const selection = `
  <a href="${url}?search_reason=search"><img src="${image}?ref=private" alt="Photo"></a>
  <div data-testid="ad-card-title">
    <a data-testid="card-title-link" href="${path}?search_reason=search#details"><h4>Test hairdryer 700 W</h4></a>
    <p data-testid="ad-price">1&nbsp;123,45 zł<span>Do negocjacji</span></p>
  </div>
  <p data-testid="location-date">Example town - 10.01.2026</p>`;
const card = body => '<div data-testid="l-card">' + body + '</div>';

test('OLX clipboard selections keep each PLN price with its own product link and optional photo', async t => {
  const { parse, requests, page, context } = await offerReader(t, 'olx', 'readOlxCards');

  const offer = { title: 'Test hairdryer 700 W', source: 'OLX', currency: 'PLN', price: '1123.45',
    url, image_url: image, condition: '' };
  assert.deepEqual(await parse(selection), [offer]);
  const unrelatedPhoto = selection.replace(url, url.replace('IDabc123', 'ID456'));
  assert.deepEqual(await parse(card(unrelatedPhoto)), [{ ...offer, image_url: '' }]);
  assert.deepEqual(await parse(selection.replace(image, 'https://invalid.example/photo')), [{ ...offer, image_url: '' }]);
  assert.deepEqual(await parse('<p data-testid="ad-price">30 zł</p>' + selection.split('<p')[0]), []);
  const invalid = [
    selection.replace('1&nbsp;123,45 zł', 'Za darmo'),
    selection.replace('1&nbsp;123,45 zł', 'Wysyłka 12 zł'),
    selection.replace('zł', 'EUR'),
    selection.replace('href="' + path, 'href="https://invalid.example' + path),
    selection + '<p data-testid="ad-price">20 zł</p>',
  ];
  assert.deepEqual(await parse(invalid.map(card).join('') + card(selection)), [offer]);

  // Use Chromium's headless clipboard to verify the markup selected by a real copy.
  const source = await context.newPage();
  await source.route('**/*', route => route.abort());
  const second = selection.replaceAll('IDabc123', 'IDdef456').replace('700 W', '900 W').replace('1&nbsp;123,45', '85');
  await source.setContent('<base href="https://www.olx.pl/"><section>' + card(selection) + card(second) + '</section>');
  await page.evaluate(() => {
    const target = document.body.appendChild(document.createElement('textarea'));
    target.onpaste = event => {
      event.preventDefault();
      target.value = event.clipboardData.getData('text/html');
    };
  });
  const copy = async select => {
    await source.bringToFront();
    await source.evaluate(select);
    await source.keyboard.press('ControlOrMeta+c');
    await page.bringToFront();
    const target = page.locator('textarea');
    await target.fill('');
    await target.press('ControlOrMeta+v');
    return parse(await target.inputValue());
  };
  const cards = await copy(() => window.getSelection().selectAllChildren(document.querySelector('section')));
  const copied = { ...offer, image_url: new URL(image).href };
  assert.deepEqual(cards, [copied, {
    ...copied, title: 'Test hairdryer 900 W', price: '85.00', url: url.replace('IDabc123', 'IDdef456'),
  }]);
  const clipped = await copy(() => {
    const amount = document.querySelector('[data-testid="ad-price"]').firstChild;
    window.getSelection().setBaseAndExtent(document.querySelector('h4').firstChild, 0, amount, amount.length);
  });
  assert.deepEqual(clipped, [{ ...offer, image_url: '' }]);
  const acrossCards = await copy(() => {
    const amount = document.querySelector('[data-testid="ad-price"]').firstChild;
    const nextTitle = document.querySelectorAll('h4')[1].firstChild;
    window.getSelection().setBaseAndExtent(amount, 0, nextTitle, nextTitle.length);
  });
  assert.deepEqual(acrossCards, []);
  assert.deepEqual(requests, []);
});
