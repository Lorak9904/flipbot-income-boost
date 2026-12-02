import { expect, test } from '@playwright/test';
import { verifySocialSessionAndLogout } from './social-session';
import { currentLegalAcceptance } from '../src/lib/legal-acceptance';

test('sign-in waits for the full Meta SDK and guides existing accounts to linking', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('flipit_cookie_consent', 'essential'));
  await page.route('**/api/auth/facebook/config/**', route => {
    const preview = new URL(route.request().url()).searchParams.get('preview') === '1';
    return route.fulfill({ json: { app_id: preview ? '123' : null, version: 'v25.0' } });
  });
  await page.route('https://connect.facebook.net/en_US/sdk.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: `window.FB = { init() {}, login() {} };
      document.addEventListener('test-meta-ready', () => {
        let attempts = 0;
        window.FB = { init(options) { if (options.fedCM !== false) throw new Error('Expected the Facebook OAuth dialog'); },
          login(callback) { callback(attempts++ ? {authResponse: {accessToken: 'test-only'}} : {}); } };
        window.fbAsyncInit();
      });
      document.documentElement.dataset.metaBootstrap = 'ready';`,
  }));
  await page.route('**/api/auth/login/facebook/', route => {
    expect(route.request().postDataJSON()).toEqual({ access_token: 'test-only', legal_acceptance: currentLegalAcceptance() });
    return route.fulfill({ status: 409, json: { code: 'facebook_link_required' } });
  });
  await page.goto('/login?facebook_preview=1');
  const button = page.getByRole('button', { name: 'Sign in with Facebook' });
  await expect(page.locator('html')).toHaveAttribute('data-meta-bootstrap', 'ready');
  await expect(button).toBeDisabled();
  await page.evaluate(() => document.dispatchEvent(new Event('test-meta-ready')));
  await button.click();
  await expect(page.getByText('Facebook sign-in did not finish. You can try again.')).toBeVisible();
  await button.click();
  await expect(page.getByText('Sign in your usual way, then link Facebook in Settings.')).toBeVisible();
  await page.goto('/login');
  await expect(page.getByLabel('Email Address')).toBeVisible();
  await expect(button).toHaveCount(0);
});

for (const device of [
  { name: 'desktop', viewport: { width: 1280, height: 900 }, isMobile: false },
  { name: 'mobile', viewport: { width: 360, height: 800 }, isMobile: true },
]) {
  test.describe(device.name, () => {
    test.use({ viewport: device.viewport, isMobile: device.isMobile, hasTouch: device.isMobile });
    for (const register of [false, true]) {
      test(`Facebook ${register ? 'registration' : 'login'} fits the form and starts a session`, async ({ page }) => {
        await page.addInitScript(() => localStorage.setItem('flipit_cookie_consent', 'essential'));
        await page.route('**/api/auth/facebook/config/**', route =>
          route.fulfill({ json: { app_id: '123', version: 'v25.0' } }));
        await page.route('https://connect.facebook.net/en_US/sdk.js', route => route.fulfill({
          contentType: 'application/javascript',
          body: `window.FB={init(){},login(done){done({authResponse:{accessToken:'test-only'}})}};window.fbAsyncInit();`,
        }));
        const user = { id: 8, name: 'Test', email: 'test@example.com', language: 'en', provider: 'facebook' };
        const token = 'qa.' + Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url') + '.qa';
        await page.route('**/api/auth/user/', route => route.fulfill({ json: user }));
        await page.route('**/api/auth/login/facebook/', route => {
          expect(route.request().postDataJSON()).toEqual({
            access_token: 'test-only', legal_acceptance: currentLegalAcceptance(),
          });
          return route.fulfill({ json: { userData: user, token, refresh_token: 'test-refresh' } });
        });
        await page.goto(register ? '/login?register=1' : '/login');
        const button = page.getByRole('button', { name: register ? 'Sign up with Facebook' : 'Sign in with Facebook' });
        await expect(button).toBeVisible();
        const rect = await button.boundingBox();
        expect(rect!.x).toBeGreaterThanOrEqual(0);
        expect(rect!.x + rect!.width).toBeLessThanOrEqual(device.viewport.width);
        await expect(page.locator('#registration-legal-copy')).toBeVisible();
        await expect(page.getByRole('checkbox')).toHaveCount(0);
        await expect(button).toBeEnabled();
        if (device.isMobile) await button.tap(); else await button.click();
        await expect(page).toHaveURL(/\/$/);
        await verifySocialSessionAndLogout(page);
      });
    }
  });
}
