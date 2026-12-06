import { test, expect } from './fixtures';

test('manifest and worker are available @pwa', async ({ dashboard: page, request }) => {
  const response = await request.get('/manifest.webmanifest');
  const manifest = await response.json();
  expect(manifest.start_url).toBeTruthy();
  for (const icon of manifest.icons) await expect(await request.get(icon.src)).toBeOK();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
});

test('private dashboard becomes offline shell and reconnects @pwa', async ({ dashboard: page, context }) => {
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.reload();
  await expect(page.getByRole('navigation')).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Bạn đang ngoại tuyến' })).toBeVisible();
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await context.setOffline(false);
  await expect(page.getByRole('navigation')).toBeVisible();
});

test('worker upgrade removes old private caches @pwa', async ({ page }) => {
  await page.goto('/sign-in');
  await page.evaluate(async () => {
    const cache = await caches.open('niks-v9');
    await cache.put('/api/state', new Response('private fixture'));
    const registration = await navigator.serviceWorker.getRegistration();
    await registration?.unregister();
  });
  await page.reload();
  await expect.poll(() => page.evaluate(async () => !(await caches.keys()).includes('niks-v9'))).toBe(true);
});

test('restoring a private page offline requires another session check @pwa', async ({ dashboard: page, context }) => {
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await expect(page.getByRole('heading', { name: 'Bạn đang ngoại tuyến' })).toBeVisible();
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await context.setOffline(false);
});
