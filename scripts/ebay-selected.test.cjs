const assert = require('node:assert/strict');
const { test } = require('node:test');
const offerReader = require('./offer-reader.cjs');

const url = 'https://www.ebay.pl/itm/123456789012';
const image = 'https://i.ebayimg.com/images/g/test/s-l500.webp';
const selection = `
  <a class="s-card__link" href="${url}?hash=private"><img src="${image}?ref=private"></a>
  <div class="su-card-container__header">
    <a class="s-card__link" href="${url}?_skw=test"><div class="s-card__title"><span>Sony WH-1000XM5</span></div></a>
  </div>
  <div class="s-card__attribute-row"><span class="s-card__price">1&nbsp;234,56 zł</span></div>
  <div>+ 25,00 zł za wysyłkę</div>`;
const wrap = html => '<li class="s-card"><div class="su-card-container">' + html + '</div></li>';

test('selected eBay.pl cards pair a single PLN price with the original title and image', async t => {
  const { parse, requests } = await offerReader(t, 'ebay', 'readEbayCards');

  const offer = { title: 'Sony WH-1000XM5', source: 'eBay', currency: 'PLN', price: '1234.56',
    url, image_url: image, condition: '' };
  assert.deepEqual(await parse(selection), [offer]);
  const withHint = selection.replace('<span>Sony WH-1000XM5</span>',
    '<span class="su-styled-text primary default">Sony WH-1000XM5</span><span class="clipped">Otwiera się w nowym oknie lub nowej karcie</span>');
  assert.deepEqual(await parse(wrap(withHint)), [offer]);
  const next = selection.replaceAll('123456789012', '123456789013').replace('1&nbsp;234,56', '780');
  assert.deepEqual(await parse(wrap(selection) + wrap(selection) + wrap(next)), [
    offer, { ...offer, url: 'https://www.ebay.pl/itm/123456789013', price: '780.00' },
  ]);
  assert.deepEqual(await parse(selection.replace(url, url + '9')), [{ ...offer, image_url: '' }]);
  assert.deepEqual(await parse(selection.replace(image, 'https://invalid.example/photo')), [{ ...offer, image_url: '' }]);
  const invalid = [
    selection.replaceAll('www.ebay.pl', 'www.ebay.pl.example'),
    selection.replace('1&nbsp;234,56 zł', '20 zł do 35 zł'),
    selection.replace('1&nbsp;234,56 zł', '20 EUR'),
    selection + '<span class="s-card__price">45 zł</span>',
    selection + '<div>3 licytacje</div>',
    '<span class="s-card__price">35 zł</span>' + selection.split('<div class="s-card__attribute-row">')[0],
  ];
  assert.deepEqual(await parse(invalid.map(wrap).join('')), []);
  assert.deepEqual(requests, []);
});
