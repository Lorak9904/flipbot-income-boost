const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const Module = require('node:module');
const { join } = require('node:path');
const test = require('node:test');
const ts = require('typescript');

function load(relativePath) {
  const filename = join(__dirname, '..', relativePath);
  const loaded = new Module(filename, module);
  loaded.filename = filename;
  loaded.paths = module.paths;
  loaded.require = name => name.startsWith('@/') ? load(`src/${name.slice(2)}.ts`) : require(name);
  loaded._compile(ts.transpileModule(readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, filename);
  return loaded.exports;
}

const intake = load('src/lib/draft-intake.ts');
const image = { id: 'photo', url: 'https://images.myflipit.live/uploads/photo.jpg', isUploaded: true };
const row = () => ({ ...intake.newIntakeRow('PLN'), images: [image] });

test('adding another item preserves the first item and creates a separate empty row', () => {
  const rows = intake.startIntakeFromItem({ title: 'Lamp', expectedPrice: '0', currency: 'EUR', images: [image], generateEnhancedImage: true });
  assert.equal(rows.length, 2);
  assert.notEqual(rows[0].id, rows[1].id);
  assert.equal(rows[0].title, 'Lamp');
  assert.equal(rows[0].price, '0');
  assert.deepEqual(rows[0].images, [image]);
  assert.equal(rows[1].currency, 'EUR');
  assert.equal(rows[1].title, '');
  assert.deepEqual(rows[1].images, []);
  assert.equal(intake.hasIntakeWork([]), false);
  assert.equal(intake.hasIntakeWork([intake.newIntakeRow('PLN')]), false);
  assert.equal(intake.hasIntakeWork(rows), true);
  assert.equal(intake.hasIntakeWork([row()]), true);
});

test('payload keeps known facts and stable retry ID without invented values', () => {
  const item = { ...row(), title: 'Lamp', description: 'Scratched base', price: '0' };
  assert.deepEqual(intake.intakePayload(item), {
    id: item.id, title: 'Lamp', description: 'Scratched base', price: '0', currency: 'PLN', images: [image.url],
  });
  assert.equal(intake.intakePayload(row()).price, null);
});

test('selection excludes saved items and incomplete uploads, but allows safe retries', () => {
  assert.equal(intake.canSubmitIntakeRow(row()), true);
  for (const changes of [{ selected: false }, { state: 'saved' }, { state: 'conflict' }, { images: [] }, { images: [{ ...image, isUploaded: false }] }]) {
    assert.equal(intake.canSubmitIntakeRow({ ...row(), ...changes }), false);
  }
  assert.equal(intake.canSubmitIntakeRow({ ...row(), state: 'unknown' }), true);
});

test('partial results keep successes; malformed results remain uncertain', () => {
  const item = row();
  assert.equal(intake.applyIntakeResult(item, { status: 'created', draft_id: item.id }).state, 'saved');
  assert.equal(intake.applyIntakeResult(item, { status: 'existing', draft_id: item.id }).existing, true);
  assert.equal(intake.applyIntakeResult(item, { status: 'created', draft_id: 'wrong' }).state, 'unknown');
  assert.equal(intake.applyIntakeResult(item, { status: 'invalid' }).state, 'invalid');
  assert.equal(intake.applyIntakeResult(item).state, 'unknown');
});

test('session recovery scopes owners and preserves uncertain retry identifiers', () => {
  const store = new Map();
  global.sessionStorage = { setItem: (key, value) => store.set(key, value), getItem: key => store.get(key) };
  const item = { ...row(), state: 'saving', images: [{ ...image, preview: 'blob:temporary', file: { private: true } }] };
  assert.equal(intake.saveIntakeSession(1, [item]), true);
  const restored = intake.readIntakeSession(1)[0];
  assert.equal(restored.id, item.id);
  assert.equal(restored.state, 'unknown');
  assert.equal(restored.images[0].preview, image.url);
  assert.equal(restored.images[0].file, undefined);
  assert.deepEqual(intake.readIntakeSession(2), []);
  global.sessionStorage.setItem = () => { throw new Error('unavailable'); };
  assert.equal(intake.saveIntakeSession(1, [item]), false);
});

test('API client validates response coverage and uses the canonical route', async () => {
  const { saveDraftIntake } = load('src/lib/api/draft-intake.ts');
  global.localStorage = { getItem: () => 'test-only' };
  const input = intake.intakePayload(row());
  global.fetch = async (url, options) => {
    assert.equal(url, '/api/items/intake/');
    assert.deepEqual(JSON.parse(options.body).items, [input]);
    return { ok: true, json: async () => ({ results: [] }) };
  };
  await assert.rejects(saveDraftIntake([input]), /invalid_intake_response/);
  global.fetch = async () => ({ ok: true, json: async () => ({ results: [{ id: input.id, status: 'created', draft_id: input.id }] }) });
  assert.equal((await saveDraftIntake([input]))[0].draft_id, input.id);
});

const { stageCheckedPrice, applyCheckedPrice } = load('src/lib/price-check-draft.ts');
const editor = load('src/lib/listing-editor-draft.ts');

function installDraftSession() {
  const store = new Map();
  global.sessionStorage = {
    setItem: (key, value) => store.set(key, value),
    getItem: key => store.get(key),
    removeItem: key => store.delete(key),
  };
  global.window = { sessionStorage };
}

test('a guest can transfer their chosen price once after signing in without putting it in the return URL', () => {
  installDraftSession();
  const id = stageCheckedPrice('Camera X', '79,95', 'EUR');
  assert.match(id, /^[0-9a-f-]{36}$/);
  assert.equal(applyCheckedPrice('stale-link', 7), 'unavailable');
  assert.equal(editor.readListingEditorDraft(7), null);
  assert.equal(applyCheckedPrice(id, 7), 'applied');
  assert.deepEqual(editor.readListingEditorDraft(7).data, {
    title: 'Camera X', expectedPrice: '79.95', currency: 'EUR', images: [], generateEnhancedImage: false,
  });
  assert.equal(applyCheckedPrice(id, 8), 'unavailable');
  assert.equal(editor.readListingEditorDraft(8), null);
});

test('invalid prices, unsupported currencies, account changes and expired transfers cannot seed a draft', t => {
  installDraftSession();
  for (const price of ['', '0', '-1', '1e3', '2.345', 'NaN']) {
    assert.equal(stageCheckedPrice('', price, 'PLN'), null);
  }
  assert.equal(stageCheckedPrice('', '50', 'CAD'), null);
  assert.equal(applyCheckedPrice(stageCheckedPrice('', '50', 'PLN', 1), 2), 'unavailable');
  const id = stageCheckedPrice('', '50', 'PLN', 2);
  const later = Date.now() + 16 * 60 * 1000;
  t.mock.method(Date, 'now', () => later);
  assert.equal(applyCheckedPrice(id, 2), 'unavailable');
  assert.equal(editor.readListingEditorDraft(2), null);
});

test('a confirmed price never overwrites an unfinished add, review, edit or batch', () => {
  installDraftSession();
  for (const saved of [
    { version: 1, kind: 'add', data: { title: '', expectedPrice: '0', currency: 'EUR', images: [] } },
    { version: 1, kind: 'add', data: { title: '', expectedPrice: '', currency: 'EUR', images: [image] } },
    { version: 1, kind: 'review', data: { data: { price: '60' } } },
    { version: 1, kind: 'review', data: { editItemId: 'old-item', data: { price: '60' } } },
  ]) {
    editor.persistListingEditorDraft(1, saved);
    assert.equal(applyCheckedPrice(stageCheckedPrice('Lamp', '20', 'GBP', 1), 1), 'conflict');
    assert.deepEqual(editor.readListingEditorDraft(1), saved);
  }
  editor.clearListingEditorDraft(1);
  const batch = [row()];
  intake.saveIntakeSession(1, batch);
  assert.equal(applyCheckedPrice(stageCheckedPrice('Lamp', '20', 'GBP', 1), 1), 'conflict');
  assert.equal(editor.readListingEditorDraft(1), null);
  assert.equal(intake.readIntakeSession(1)[0].id, batch[0].id);
});
