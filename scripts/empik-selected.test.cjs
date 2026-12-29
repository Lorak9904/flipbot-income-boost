const assert = require('node:assert/strict');
const { test } = require('node:test');
const offerReader = require('./offer-reader.cjs');

// Reconstructed from indexed Empik search results. The price precedes the h2 product link.
const path = '/smartfon-apple-iphone-15-128gb-black-mtp03-apple,p1709120332,elektronika-p';
const url = 'https://www.empik.com' + path;
const photo = 'https://ecsmedia.pl/c/phone-a.jpg';
const selection = `
  <a href="${url}?tracking=1"><img src="${photo}?ref=private" alt="Photo"></a>
  <div><span>3&nbsp;121</span><span>,99&nbsp;zł</span></div>
  <button></button><span>4,9</span>
  <div><h2><a href="${path.replaceAll(',', '%2C')}#detail">Smartfon Apple iPhone 15 128GB Black</a></h2>
    <a href="/marka/apple">Apple</a><p>Dostawa 12,99 zł</p><button>Dodaj do koszyka</button>
  </div>`;
const card = body => '<div>' + body + '</div>';

test('Empik clipboard pairs only one selected PLN price with its direct product link', async t => {
  const { parse, requests } = await offerReader(t, 'empik', 'readEmpikCards');

  const offer = { title: 'Smartfon Apple iPhone 15 128GB Black', source: 'Empik', currency: 'PLN',
    price: '3121.99', url, image_url: photo, condition: '' };
  assert.deepEqual(await parse(selection), [offer]);
  const nested = selection.replace('</a>', '</a>TOP<div>') + '<img src="https://marketplace.empik.com/mmp/media/shop-logo/21133"></div>';
  assert.deepEqual(await parse(card(nested)), [offer]);
  const otherUrl = 'https://www.empik.com/suszarka-diffon,p1805822022,agd-p';
  const second = '<p>outlet 359 zł</p><h2><a href="' + otherUrl + '">Diffon</a></h2>';
  assert.deepEqual(await parse(card(selection) + card(second) + card(selection)), [
    offer, { ...offer, url: otherUrl, title: 'Diffon', price: '359.00', image_url: '', condition: 'Outlet' },
  ]);
  const unsafeImage = selection.replace(photo, 'https://ecsmedia.pl.invalid.example/track.jpg');
  assert.deepEqual(await parse(unsafeImage), [{ ...offer, image_url: '' }]);
  const bad = [
    selection.replace(url, otherUrl),
    selection.replace('href="/smartfon', 'href="https://invalid.example/smartfon'),
    selection.replace('zł', 'EUR'), selection.replace('3&nbsp;121', 'Dostawa 3&nbsp;121'),
    selection.replace('3&nbsp;121', '200,00 zł 3&nbsp;121'),
    selection.replace('#detail', '?sponsored=true'),
    second.replace('359 zł', '<del>359 zł</del>'),
    second + '<p>Produkt niedostępny do zakupu przez internet</p>',
    '<h2><a href="' + url + '">Phone</a></h2><span>10 zł</span>',
    '<p>10 zł</p><h2><a href="' + url + '">Phone</a></h2><h2><a href="' + otherUrl + '">Diffon</a></h2>',
  ];
  assert.deepEqual(await parse(bad.map(card).join('') + card(selection)), [offer]);
  assert.deepEqual(requests, []);
});
