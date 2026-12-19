const assert = require('node:assert/strict');
const test = require('node:test');
const load = require('./load-intake.cjs');

const { readSheet, MAX_SHEET_BYTES } = load('lib/intake/sheet');
const { fetchSource } = load('lib/intake/feed');
const { prepareItems } = load('lib/intake/prepare');
const { zipSync } = require('fflate');
const read = (content, name = 'items.csv', language = 'en') =>
  readSheet(new File([content], name), 'USD', language);

test('three similar lamps retain their folders, parts, condition, photos and quoted Polish notes', async () => {
  const items = await read([
    '\uFEFFSKU;Folder;Tytuł;Stan;Części;Uwagi;Cena;Waluta;Zdjęcia',
    'L1;01;Lampa;nowa;kabel;"biała; ""retro""";19,99;pln;01/a.jpg|01/b.jpg',
    'L2;02;Lampa;używana;bez kabla;"rysa\nna podstawie";12;PLN;02/c.jpg',
    'L3;03;Lampa;uszkodzona;bez klosza;;0;PLN;03/d.jpg',
  ].join('\r\n'), 'lampy.csv', 'pl');
  assert.deepEqual(items.map(item => item.key), ['01', '02', '03']);
  assert.deepEqual(items[0].photos, ['01/a.jpg', '01/b.jpg']);
  assert.equal(items[0].price, '19.99');
  assert.match(items[0].description, /biała; "retro"/);
  assert.match(items[1].description, /bez kabla\nrysa\nna podstawie/);
  assert.match(items[2].description, /uszkodzona/);
  assert.equal(items[2].price, '0');
  assert.deepEqual(items.flatMap(item => item.warnings), []);
});

test('supplier variants stay separate and stale, missing and unsupported prices prompt review', async () => {
  const items = await read([
    'sku,title,variant,size,price,currency,updated_at,Image URL',
    'A,"Shirt, linen",White,M,29.50,EUR,2000-09-10,https://images.example.com/white.jpg',
    'A,"Shirt, linen",Blue,L,,GBP,,',
    'B,,Grey,S,50,CAD,,',
  ].join('\n'));
  assert.equal(items.length, 3);
  assert.deepEqual(items[0].photos, ['https://images.example.com/white.jpg']);
  assert.match(items[0].warnings.join(), /out of date/);
  assert.deepEqual(items[0].price_review, { as_of: '2000-09-10' });
  assert.match(items[1].description, /Blue\nSize: L/);
  assert.match(items[1].warnings.join(), /price/);
  assert.match(items[2].warnings.join(), /title.*currency/);
  assert.equal(items[2].price, '');
});

test('TSV and JSON retain identifiers, detect unsafe photo links and skip formula values', async () => {
  const [item] = await read('sku\ttitle\tprice\tcurrency\n0003\tBook\t=12+9\tUSD', 'items.tsv');
  assert.equal(item.key, '0003');
  assert.equal(item.price, '');
  assert.match(item.warnings.join(), /formula/);
  const [row] = await read(JSON.stringify([{
    id: 19, title: 'Lamp', price: 2, stale: true, image_urls: ['a.jpg', 'https://localhost/a.jpg', '../b.jpg'],
  }]), 'rest.json', 'pl');
  assert.equal(row.key, '19');
  assert.deepEqual(row.price_review, { as_of: null });
  assert.deepEqual(row.photos, ['a.jpg']);
  assert.match(row.warnings.join(), /zdjęć.*waluta.*nieaktualna/);
});

test('malformed sheets and excessive sizes fail as a whole without truncating to the first ten rows', async () => {
  assert.equal((await read('title\n' + 'Lamp\n\n'.repeat(10))).length, 10);
  await assert.rejects(read('title\n' + 'Lamp\n\n'.repeat(11)), /10/);
  await assert.rejects(read('title,photos\nLamp,' + 'a.jpg|'.repeat(10) + 'b.jpg'), /10 photos/);
  await assert.rejects(read('title,price\n"Lamp,10'), /headers/);
  await assert.rejects(read('title,price\nLamp,10,99'), /headers/);
  await assert.rejects(read('title,name\nLamp,Book'), /same field/);
  await assert.rejects(read('something\nunknown'), /headers/);
  await assert.rejects(read('[{"title":"Lamp"},null]', 'feed.json'), /JSON/);
  await assert.rejects(read(new Uint8Array(MAX_SHEET_BYTES + 1)), /2 MiB/);
  await assert.rejects(read('not an archive', 'broken.xlsx'), /XLSX/);
});

test('a missing unit photo never borrows a matching filename from another folder', async () => {
  const header = new Uint8Array([255, 216, 255, 224]);
  const records = 'folder,title,photos\nA,Lamp,front.jpg\nB,Lamp,front.jpg';
  const { items } = await prepareItems([
    { path: 'sheet.csv', file: new File([records], 'sheet.csv') },
    { path: 'pallet/B/front.jpg', file: new File([header], 'front.jpg') },
  ], 'USD', 'en');
  assert.equal(items.length, 2);
  assert.equal(items[0].files.length, 0);
  assert.match(items[0].warnings.join(), /assignment/);
  assert.equal(items[1].files.length, 1);
});

test('an archive with unsafe paths or a disguised non-image never reaches upload', async () => {
  for (const path of ['../item.jpg', 'item.jpg']) {
    const zip = zipSync({ [path]: new TextEncoder().encode('<svg />') });
    const file = new File([zip], 'items.zip');
    await assert.rejects(prepareItems([{ path: file.name, file }], 'USD', 'en'), /ZIP|image file/);
  }
});

test('unsafe sources fail before any request', async t => {
  const spy = t.mock.method(global, 'fetch', () => { throw new Error(); });
  for (const address of [
    'http://example.org', 'https://localhost', 'https://192.168.10.1', 'https://[::1]',
    'https://0x7f000001', 'https://printer.local', 'https://user:pass@example.org',
    'https://example.org/?access_token=secret', 'https://example.org/?X-Amz-Signature=secret',
  ]) await assert.rejects(fetchSource(address, 100, 'en'), /public HTTPS/);
  assert.equal(spy.mock.callCount(), 0);
});

test('public feeds use cookie-free GET, enforce streamed limits and infer extension from MIME', async t => {
  const address = 'https://inventory.example.org/view?limit=10';
  const spy = t.mock.method(global, 'fetch', async () =>
    new Response('[{"title":"Lamp"}]', { headers: { 'Content-Type': 'application/json; charset=utf-8' } }));
  const file = await fetchSource(address, 100, 'en');
  assert.equal(file.name, 'source.json');
  assert.equal((await readSheet(file, 'EUR', 'en'))[0].title, 'Lamp');
  const [url, options] = spy.mock.calls[0].arguments;
  assert.equal(url, address);
  assert.equal(options.method, 'GET');
  assert.equal(options.credentials, 'omit');
  assert.equal(options.referrerPolicy, 'no-referrer');
  assert.equal(options.mode, 'cors');
  assert.equal(options.redirect, 'error');
  await assert.rejects(fetchSource(address, 3, 'en'), /size/);
  spy.mock.mockImplementation(async () => new Response(null, { status: 302 }));
  await assert.rejects(fetchSource(address, 100, 'en'), /CORS/);
});
