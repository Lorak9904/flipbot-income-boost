const assert = require('node:assert/strict');
const { test } = require('node:test');
const offerReader = require('./offer-reader.cjs');

const item = 'https://www.facebook.com/marketplace/item/123456789';
const selection = `
  <a href="${item}/?ref=search&amp;tracking=discard#details">
    <img alt="Sony WH-1000XM5 w: Warszawa" src="https://scontent.example.invalid/photo?signature=discard">
    <div><span dir="auto">1&nbsp;099,50 zł</span></div>
    <span dir="auto"><span>Sony WH-1000XM5</span></span>
    <span dir="auto">Warszawa</span>
  </a>
  <span dir="auto">Seller name</span>`;

test('Facebook selections only keep a single verified title, direct link and PLN price per card', async t => {
  const { parse, requests } = await offerReader(t, 'facebook', 'readFacebookCards');

  const expected = { source: 'Facebook', price: '1099.50', currency: 'PLN', title: 'Sony WH-1000XM5',
    url: item, image_url: '', condition: '' };
  const second = selection.replace('123456789', '67890').replace('1&nbsp;099,50 zł', '950 PLN');
  assert.deepEqual(await parse(selection + second + selection), [expected, {
    ...expected, price: '950.00', url: 'https://www.facebook.com/marketplace/item/67890',
  }]);

  const rejected = [
    selection.replace('facebook.com/', 'facebook.com.invalid/'),
    selection.replace('www.facebook.com', 'user@www.facebook.com'),
    selection.replace('123456789', '123456789/posts'),
    selection.replace('zł', 'EUR'),
    selection.replace('1&nbsp;099,50 zł', 'Shipping 20 PLN'),
    selection.replace('Warszawa</span>', '900 zł</span>'),
    selection.replace('1&nbsp;099,50 zł', '<del>1 099 zł</del>'),
    selection.replace('1&nbsp;099,50 zł', '950 zł<span dir="auto">1 099 zł</span>'),
    selection.replace('<span>Sony WH-1000XM5</span>', ''),
    selection.replace('Sony WH-1000XM5 w:', 'Different item in'),
    selection.replace('1&nbsp;099,50 zł', '') + '<span dir="auto">100 zł</span>',
  ];
  assert.deepEqual(await parse(rejected.join('')), []);
  assert.deepEqual(requests, []);
});
