const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('navbar exposes mobile menu and current-page state accessibly', () => {
  const source = read('src/components/Navbar.tsx');

  assert.match(source, /aria-expanded=\{isOpen\}/);
  assert.match(source, /aria-controls="mobile-navigation"/);
  assert.match(source, /aria-current=\{active \? 'page' : undefined\}/);
  assert.match(source, /<DropdownMenuItem asChild key=\{item\.name\}>/);
  assert.match(source, /min-h-11/);
});

test('navbar and footer use the Folded Palm on their warm-paper theme surfaces', () => {
  const navbar = read('src/components/Navbar.tsx');
  const footer = read('src/components/Footer.tsx');

  assert.match(navbar, /bg-header text-inverse/);
  assert.match(navbar, /\/brand\/folded-palm\.svg/);
  assert.match(footer, /bg-card text-foreground/);
  assert.match(footer, /\/brand\/folded-palm-ink\.svg/);
  assert.match(read('public/brand/folded-palm.svg'), /viewBox="0 0 76 66"/);
});

test('footer navigation landmarks are labelled with localized headings', () => {
  const footer = read('src/components/Footer.tsx');

  assert.match(footer, /aria-label=\{t\.productTitle\}/);
  assert.match(footer, /aria-label=\{t\.tutorialsTitle\}/);
  assert.match(footer, /aria-label=\{t\.supportTitle\}/);
});
