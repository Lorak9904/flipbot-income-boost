import { expect, type Page } from '@playwright/test';

export async function verifySocialSessionAndLogout(page: Page) {
  await expect(page).toHaveURL(/\/user\/items$/);
  await page.reload();
  const menuToggle = page.locator('[aria-controls="mobile-navigation"]');
  if (await menuToggle.isVisible()) await menuToggle.click();
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect.poll(() => page.evaluate(() =>
    ['flipit_user', 'flipit_token', 'flipit_refresh_token'].map(key => localStorage.getItem(key))
  )).toEqual([null, null, null]);
  await page.goto('/settings');
  await expect(page).toHaveURL(/\/login(?:\?|$)/);
}
