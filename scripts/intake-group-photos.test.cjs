const assert = require('node:assert/strict');
const test = require('node:test');
const load = require('./load-intake.cjs');

const { groupLoosePhotos } = load('lib/intake/group-photos');

test('descriptive names keep four items separate, in first-seen and selected photo order', async () => {
  const files = ['Lamp-A-02.jpg', 'lamp-b-1.jpg', 'Krzesło_1.jpeg', 'lamp-a-1.png', 'radio 1.jpg', 'krzesło_2.jpg']
    .map(name => ({ name }));
  const [a, b, c, d, e, f] = files;
  assert.deepEqual(await groupLoosePhotos(files), [[a, d], [b], [c, f], [e]]);
});

test('all photos survive a full item and more than ten suggested items', async () => {
  const files = Array.from({ length: 12 }, (_, i) => ({ name: `lamp-a-${i + 1}.jpg` }));
  assert.deepEqual(await groupLoosePhotos(files), [files.slice(0, 10), files.slice(10)]);
  const camera = Array.from({ length: 12 }, (_, i) => ({ name: `IMG_${i}.jpg` }));
  assert.deepEqual(await groupLoosePhotos(camera), camera.map(file => [file]));
});

function installCanvas(t) {
  let closed = 0;
  let data;
  global.createImageBitmap = async ({ pixels }) => {
    if (!pixels) throw new Error('Unsupported image');
    return { pixels, close() { closed++; } };
  };
  global.document = {
    createElement: () => ({
      getContext: () => ({
        drawImage(bitmap) { data = bitmap.pixels; },
        getImageData: () => ({ data }),
      }),
    }),
  };
  t.after(() => {
    delete global.createImageBitmap;
    delete global.document;
  });
  return () => closed;
}

function shot(name, brightness) {
  const pixels = new Uint8ClampedArray(16 * 16 * 4).fill(255);
  for (let y = 2; y < 14; y++) {
    for (let x = 2; x < 14; x++) pixels.set([brightness, brightness, brightness], (y * 16 + x) * 4);
  }
  return { name, pixels };
}

test('camera suggestions compare to the first shot and stop at visual changes or failed decodes', async t => {
  const closed = installCanvas(t);
  const a = shot('IMG_001.jpg', 10);
  const b = shot('IMG_002.jpg', 30);
  const c = shot('IMG_003.jpg', 50);
  const d = shot('PXL_004.jpg', 200);
  const broken = { name: 'DSC_005.heic' };
  const e = shot('123456.jpg', 200);
  assert.deepEqual(await groupLoosePhotos([a, b, c, d, broken, e]), [[a, b], [c], [d], [broken], [e]]);
  assert.equal(closed(), 5);
});

test('a localized high-contrast defect separates otherwise matching units', async t => {
  installCanvas(t);
  const intact = shot('IMG_1.jpg', 150);
  const damaged = shot('IMG_2.jpg', 150);
  const detail = shot('IMG_3.jpg', 155);
  for (const file of [damaged, detail]) {
    for (let x = 5; x < 9; x++) file.pixels.set([0, 0, 0], (8 * 16 + x) * 4);
  }
  assert.deepEqual(await groupLoosePhotos([intact, damaged, detail]), [[intact], [damaged, detail]]);
});
