import { expect, test } from '@playwright/test';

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
        window.FB = { init() {}, login(callback) { callback({authResponse: {accessToken: 'test-only'}}); } };
        window.fbAsyncInit();
      });
      document.documentElement.dataset.metaBootstrap = 'ready';`,
  }));
  await page.route('**/api/auth/login/facebook/', route => {
    expect(route.request().postDataJSON()).toEqual({ access_token: 'test-only' });
    return route.fulfill({ status: 409, json: { code: 'facebook_link_required' } });
  });
  await page.goto('/login?facebook_preview=1');
  const button = page.getByRole('button', { name: 'Continue with Facebook' });
  await expect(page.locator('html')).toHaveAttribute('data-meta-bootstrap', 'ready');
  await expect(button).toBeDisabled();
  await page.evaluate(() => document.dispatchEvent(new Event('test-meta-ready')));
  await button.click();
  await expect(page.getByText('Sign in your usual way, then link Facebook in Settings.')).toBeVisible();
  await page.goto('/login');
  await expect(page.getByLabel('Email Address')).toBeVisible();
  await expect(button).toHaveCount(0);
});
