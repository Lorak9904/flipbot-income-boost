const assert = require('node:assert/strict');
const { test } = require('node:test');
const offerReader = require('./offer-reader.cjs');

const asin = 'B0BTD97FVZ';
const url = 'https://www.amazon.pl/dp/' + asin;
const photo = 'https://m.media-amazon.com/images/I/71pHGeQD4uL._AC_UL320_.jpg';
const href = '/Bellissima-2300-W/dp/' + asin + '/ref=sr_1_1?keywords=private';
const title = '<div data-cy="title-recipe"><a href="' + href + '"><h2><span>Bellissima 2300 W</span></h2></a></div>';
const price = `<span class="a-price">
  <span class="a-offscreen">3&nbsp;198,92 zł</span>
  <span aria-hidden="true"><span class="a-price-whole">3&#8239;198<span class="a-price-decimal">,</span></span><span class="a-price-fraction">92</span><span class="a-price-symbol">zł</span></span>
</span>`;
const selection = `
  <a href="${url}"><img class="s-image" src="${photo}?ref=private"></a>
  ${title}
  <div data-cy="price-recipe"><a href="${href}">${price}</a>
    <span class="a-price a-text-price"><span class="a-offscreen">3 499,00 zł</span></span>
  </div>`;
const card = body => '<div data-component-type="s-search-result" data-asin="' + asin + '">' + body + '</div>';

test('selected Amazon.pl cards preserve complete Polish prices without loading pasted content', async t => {
  const { parse, requests } = await offerReader(t, 'amazon', 'readAmazonCards');

  const offer = { title: 'Bellissima 2300 W', source: 'Amazon', currency: 'PLN', price: '3198.92',
    url, image_url: photo, condition: '' };
  assert.deepEqual(await parse(selection), [offer]);
  const alternate = photo.replace('/images/I/', '/images/W/BW_MEDIAX_AVIF_MEASUREMENT_1306696-T4/images/I/');
  assert.deepEqual(await parse(card(selection.replace(photo, alternate))), [{ ...offer, image_url: alternate }]);
  assert.deepEqual(await parse(card(selection) + card(selection)), [offer]);
  const other = card(selection).replaceAll(asin, 'B0C6B7M2M8').replace('3&nbsp;198,92', '162,69').replace('2300 W', '1400 W');
  assert.deepEqual(await parse(card(selection) + other), [
    offer, { ...offer, url: 'https://www.amazon.pl/dp/B0C6B7M2M8', title: 'Bellissima 1400 W', price: '162.69' },
  ]);
  const split = selection.replace('<span class="a-offscreen">3&nbsp;198,92 zł</span>', '');
  assert.deepEqual(await parse(card(split)), [offer]);
  const legacy = '<h2><a href="' + url + '">Old layout</a></h2>' + price.replace('3&nbsp;198,92', '395,57');
  assert.deepEqual(await parse(legacy), [{ ...offer, title: 'Old layout', price: '395.57', image_url: '' }]);
  assert.deepEqual(await parse(card(selection.replace(photo, 'https://invalid.example/photo'))), [{ ...offer, image_url: '' }]);
  assert.deepEqual(await parse(card(selection.replace(url, url.replace(asin, 'B0C6B7M2M8')))), [{ ...offer, image_url: '' }]);
  assert.deepEqual(await parse(price + title), []);
  const invalid = [
    selection.replace(href, 'https://www.amazon.pl.invalid.example/dp/' + asin),
    selection.replace(href, '/sspa/click?url=/dp/' + asin),
    selection.replace(href, '/dp/' + asin + 'X'),
    selection.replace(href, '/dp/B0C6B7M2M8'),
    selection.replace(title, '<span class="puis-sponsored-label-text">Sponsorowane</span>' + title),
    selection.replace('title-recipe">', 'title-recipe"><span>Sponsored</span> '),
    selection.replace(price, '<a href="/dp/B0C6B7M2M8">' + price + '</a>'),
    selection.replace('3&nbsp;198,92 zł', '3 19,92 zł'),
    selection.replace('3&nbsp;198,92 zł', '3 198,92 EUR'),
    selection.replace('3&nbsp;198,92 zł', 'Wysyłka 12 zł'),
    selection.replace(price, price + price),
  ];
  assert.deepEqual(await parse(invalid.map(card).join('')), []);
  assert.deepEqual(requests, []);
});
