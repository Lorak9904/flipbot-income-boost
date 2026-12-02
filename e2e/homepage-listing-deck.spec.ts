import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('flipit_cookie_consent', 'essential'));
});

test('homepage rotates the sample listing and pauses on request', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const bag = page.getByRole('button', { name: 'Brown leather shoulder bag' });
  const chair = page.getByRole('button', { name: 'Oak lounge chair' });
  const headphones = page.getByRole('button', { name: 'Wireless over-ear headphones' });
  await expect(bag).toHaveAttribute('aria-pressed', 'true');
  await expect(chair).toHaveAttribute('aria-pressed', 'true', { timeout: 10000 });
  await page.getByRole('button', { name: 'Pause listing animation' }).click();
  await expect(page.getByRole('button', { name: 'Play listing animation' })).toBeVisible();
  await headphones.click();
  await expect(headphones).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Review options', { exact: true })).toHaveCount(6);
  await page.getByRole('link', { name: 'Review listing', exact: true }).click();
  await expect(page).toHaveURL(/\/login\?register=1/);
});

test('Polish mobile homepage keeps the demo available with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/pl');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Wstrzymaj animację ogłoszeń' })).toHaveCount(0);
  const signup = page.locator('header, nav').getByRole('link', { name: 'Załóż konto', exact: true });
  await expect(signup).toBeVisible();
  const marketplaceStrip = page.locator('#marketplaces');
  await expect(marketplaceStrip.locator('img')).toHaveCount(5);
  await expect.poll(() => marketplaceStrip.locator('img').evaluateAll(nodes =>
    nodes.every(node => (node as HTMLImageElement).naturalWidth > 0))).toBe(true);
  const position = () => marketplaceStrip.evaluate(node => node.getBoundingClientRect().top + window.scrollY);
  const originalY = await position();
  const chair = page.getByRole('button', { name: 'Dębowy fotel' });
  await chair.click();
  await expect(chair).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('slider')).toBeVisible();
  expect(Math.abs(await position() - originalY)).toBeLessThan(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
