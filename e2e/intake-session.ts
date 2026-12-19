import type { Page } from '@playwright/test';

const user = { id: 'intake-browser-test', name: 'Intake Tester', email: 'intake@example.com', provider: 'email', language: 'en' };
const firstId = 'd6ad4583-ff23-4fdb-baa5-814a38b492f8';
const secondId = '214114b0-e6af-4fd6-b722-4e91ad97f365';
const photo = (id: string) => ({ id, url: `https://images.myflipit.live/uploads/${id}.jpg`, isUploaded: true });
const item = (id: string, title: string) => ({
  id, title, description: 'Small scratch on the base.', price: '', currency: 'PLN',
  images: [photo(id)], selected: true, state: 'draft',
});

async function prepare(page: Page, language = 'en', seed = false) {
  const account = { ...user, language };
  const jwt = `header.${Buffer.from(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64')}.test`;
  await page.addInitScript(({ account, jwt, rows }) => {
    localStorage.setItem('flipit_token', jwt);
    localStorage.setItem('flipit_user', JSON.stringify(account));
    localStorage.setItem('flipit_cookie_consent', 'essential');
    document.cookie = `lang=${account.language}; path=/`;
    const key = `flipit:draft-intake:v1:${account.id}`;
    if (rows.length && !sessionStorage.getItem(key)) sessionStorage.setItem(key, JSON.stringify(rows));
  }, { account, jwt, rows: seed ? [item(firstId, 'Lamp'), item(secondId, 'Chair')] : [] });
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') {
      if (route.request().resourceType() === 'image') {
        await route.fulfill({ contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64') });
      } else await route.abort();
      return;
    }
    if (!url.pathname.startsWith('/api/')) { await route.continue(); return; }
    let body: unknown = {};
    if (url.pathname === '/api/auth/user/') body = account;
    if (url.pathname === '/api/user/profile/') body = { ...account, first_listing_coach_state: { status: 'dismissed', open: false } };
    if (url.pathname.startsWith('/api/credits/')) body = { plan: 'start', publish_remaining: 5, image_remaining: 5 };
    if (url.pathname === '/api/platforms/health-check/') body = { platforms: {} };
    if (url.pathname === '/api/platforms/capabilities/') body = { version: 1, operations: [], marketplaces: Object.fromEntries(['ebay', 'allegro', 'vinted', 'olx', 'etsy', 'facebook'].map(name => [name, { overall_status: 'beta', capabilities: {} }])) };
    if (url.pathname === `/api/items/${firstId}/`) body = {
      ...item(firstId, 'Lamp'), uuid: firstId, status: 'draft', images: [photo(firstId)],
      price: null, brand: null, condition: null, category: null, size: null, platforms: [], publish_results: [], marketplace_attributes: {},
    };
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
  });
}

export { firstId, secondId, photo, prepare };
