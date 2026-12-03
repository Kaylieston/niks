import { test, expect } from './fixtures';

test('signed out homepage reaches sign in @smoke', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.headers()['content-security-policy']).toMatch(/script-src[^;]+nonce-/);
  await expect(page.getByRole('button', { name: 'Đăng nhập', exact: true })).toBeVisible();
});

test('dashboard and all tabs render without overflow or runtime errors @smoke', async ({ dashboard: page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const name of ['Hôm nay', 'Lịch trình', 'Tiến độ', 'Tủ đồ', 'Cảm xúc']) {
    await page.getByRole('navigation').getByRole('button', { name, exact: true }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }
  expect(errors).toEqual([]);
});

test('settings contains and restores keyboard focus', async ({ dashboard: page }) => {
  const trigger = page.getByRole('button', { name: 'Cài đặt', exact: true });
  await trigger.click();
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});
