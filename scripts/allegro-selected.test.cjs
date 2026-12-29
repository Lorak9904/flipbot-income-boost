const assert = require('node:assert/strict');
const { test } = require('node:test');
const offerReader = require('./offer-reader.cjs');

const product = 'https://allegro.pl/produkt/nawilzacz-powietrza-tavo-auren-3dd7d192-8a3b-4364-8ce4-773a44f7a79f';
const title = 'Nawilżacz powietrza TAVO AUREN';
const image = 'https://a.allegroimg.com/s360/abcdef/090909090909/Nawilzacz-TAVO';
const heading = '<h2><a href="' + product + '?tracking=1">' + title + '</a></h2>';
const price = '<p aria-label="329,90&nbsp;zł aktualna cena"></p>';
const selection = [
  '<a href="' + product + '"><img src="' + image + '?tracking=1" onerror="document.title=\'bad\'"></a>',
  heading, '<s>399,90 zł</s>', price, '<p>344,89 zł z dostawą</p>',
].join('');
const card = body => '<article>' + body + '</article>';

test('Allegro selection keeps each current price tied to its product, seller and photo', async t => {
  const { parse: read, requests, page } = await offerReader(t, 'allegro', 'readAllegroCards');

  const offer = { title, url: product, price: '329.90', source: 'Allegro', currency: 'PLN' };
  const full = { ...offer, image_url: image, condition: '' };
  assert.deepEqual(await read(selection), [full]);
  const file = '<!doctype html><script>document.title="bad"</script>' + card(selection) + card(selection);
  assert.deepEqual(await read(file), [full]);
  assert.deepEqual(await page.evaluate(html => window.reader.parseAllegroOffers(html), file), [offer]);

  const seller = selection.replace('?tracking=1">' + title, '">' + title)
    .replaceAll(product, product + '?offerId=1234567890&other=ref')
    .replace('329,90', '1&#8239;299,99');
  assert.deepEqual(await read(card(selection) + card(seller)),
    [full, { ...full, price: '1299.99', url: product + '?offerId=1234567890' }]);
  const relative = selection.replaceAll(product, '/oferta/1234567890').replace('img src=', 'img data-src=');
  assert.deepEqual(await read(card(relative)), [{ ...full, url: 'https://allegro.pl/oferta/1234567890' }]);
  assert.deepEqual(await read(card('<img src="' + image + '">' + heading + price)), [full]);
  const target = 'https://allegro.pl/oferta/19027997485';
  const ad = destination => card(selection.replaceAll(product + '?tracking=1',
    'https://allegro.pl/events/clicks?type=click&amp;redirect=' + encodeURIComponent(destination))
    .replaceAll(product, target));
  assert.deepEqual(await read(ad(target + '?bi_s=ad&bi_m=listing')), [{ ...full, url: target, sponsored: true }]);
  assert.deepEqual(await read(ad(target.replace('allegro.pl', 'allegro.pl.evil.test')) + ad(target + '/other')), []);
  assert.deepEqual(await read(card(heading.replace('?tracking=1', '#offerId=1234567890') + price)),
    [{ ...full, image_url: '' }]);
  assert.deepEqual(await read(price + heading), []);
  assert.deepEqual(await read(selection + selection), []);
  const invalid = [
    selection.replaceAll(product, 'https://allegro.pl.evil.test/oferta/bad'),
    selection.replaceAll(product, 'https://allegro.pl/events/click'),
    selection.replaceAll(product, '/oferta/%2e%2e'),
    selection.replaceAll(product, 'javascript:alert(1)'),
    selection.replace('aktualna cena', 'najniższa cena z 30 dni'),
    selection.replace('zł aktualna cena', 'EUR aktualna cena'),
    selection.replace('329,90', '3 29,90'),
    selection.replace('329,90', '0,00'),
    selection + price,
  ];
  assert.deepEqual(await read(invalid.map(card).join('')), []);
  for (const body of [selection.replace(image, 'https://a.allegroimg.com.evil.test/photo'),
    selection.replace(product, '/oferta/9988776655')]) {
    assert.deepEqual(await read(card(body)), [{ ...full, image_url: '' }]);
  }
  assert.notEqual(await page.title(), 'bad');
  assert.deepEqual(requests, []);
});
