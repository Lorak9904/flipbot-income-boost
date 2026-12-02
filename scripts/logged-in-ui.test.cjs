const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('inventory and editor use paper surfaces with a charcoal photo preview', () => {
  const dashboard = read('src/pages/UserItemsPage.tsx');
  const editor = read('src/components/listing-editor/ListingEditorCore.tsx');
  const review = read('src/components/ReviewItemForm.tsx');
  const detail = read('src/components/listing-detail/ListingDetailSections.tsx');

  assert.match(dashboard, /divide-y divide-border rounded-lg border border-border bg-card/);
  assert.match(editor, /border-border bg-card/);
  assert.match(review, /bg-preview.*aria-labelledby="review-photos-heading"/);
  assert.match(detail, /border-preview bg-preview text-inverse/);
});

test('marketplace actions and listing disclosure retain accessible touch targets', () => {
  const connections = read('src/components/ConnectAccountCardCompact.tsx');
  const detailSections = read('src/components/listing-detail/ListingDetailSections.tsx');

  assert.match(connections, /min-h-11 px-3 py-2 text-xs/);
  assert.match(connections, /min-h-11 text-foreground/);
  assert.match(detailSections, /min-h-11 w-full justify-between/);
});
