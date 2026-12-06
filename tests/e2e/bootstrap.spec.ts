import { expect, test } from "./fixtures";
import { seedStartupChecks, startupDay, startupTime, startupTimezone } from "./startup-fixture";

test.use({ timezoneId: startupTimezone, serviceWorkers: "block" });

test("Today makes one browser-date startup data request", async ({ dashboard: page }) => {
  await page.clock.setFixedTime(new Date("2026-12-05T18:00:00Z"));
  const urls: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (["/api/state", "/api/history", "/api/bootstrap"].includes(url.pathname)) {
      urls.push(url.pathname + url.search);
    }
  });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Hi Reviewer", exact: true })).toBeVisible();
  expect(urls).toEqual([`/api/bootstrap?today=${startupDay}`]);
});

test("bootstrap protects private state and keeps older checks available to Progress", async ({ dashboard: page, request }) => {
  const { userId } = await seedStartupChecks(page, 60);
  const url = `/api/bootstrap?today=${startupDay}`;
  expect((await request.get(url)).status()).toBe(401);
  expect((await page.request.get(url, { headers: { "x-niks-account": "another-account" } })).status()).toBe(409);
  expect((await page.request.get("/api/bootstrap?today=bad-date")).status()).toBe(400);

  const response = await page.request.get(url);
  await expect(response).toBeOK();
  expect(response.headers()["cache-control"]).toContain("no-store");
  const boot = await response.json();
  expect(boot.state.user.id).toBe(userId);
  expect(boot.state).not.toHaveProperty("personalLetters");
  expect(boot.state.canMigrateLegacyPhotos).toBe(false);
  expect(Object.keys(boot.state.checks)).toHaveLength(42);
  expect(boot.streakCarry).toBe(18);
  await page.clock.setFixedTime(startupTime);
  await page.reload();
  const nav = page.getByRole("navigation");
  const [older] = await Promise.all([
    page.waitForResponse((res) => new URL(res.url()).pathname === "/api/history" && new URL(res.url()).searchParams.has("before")),
    nav.getByRole("button", { name: "Tiến độ", exact: true }).click(),
  ]);
  const history = await older.json();
  expect(Object.keys(history.checks).some((key) => key < boot.checksFrom)).toBe(true);
  await expect(page.getByRole("heading", { name: "Tiến độ", exact: true })).toBeVisible();
  const previous = page.getByRole("button", { name: "Trước", exact: true });
  await previous.click();
  await previous.click();
  await expect(page.locator(".big-score b")).toHaveText(/^[7-8]\d$/);
});

test("a saved cycle edit can retry a failed long-streak refresh", async ({ dashboard: page }) => {
  await seedStartupChecks(page, 60, true);
  await page.clock.setFixedTime(startupTime);
  await page.reload();
  const streak = page.getByRole("button", { name: /Chuỗi ngày/ });
  await expect(streak).toContainText("59 ngày");
  let attempts = 0;
  await page.route("**/api/bootstrap?today=*", async (route) => {
    if (++attempts === 1) await route.fulfill({ status: 503, json: { error: "Fixture failure" } });
    else await route.continue();
  });
  await page.getByRole("button", { name: "Cài đặt", exact: true }).click();
  await page.getByRole("button", { name: "Đổi sang tuần còn lại", exact: true }).click();
  await page.keyboard.press("Escape");
  const retry = page.getByRole("button", { name: "Thử lại cập nhật chuỗi ngày", exact: true });
  await expect(retry).toBeVisible();
  const saved = await page.request.get("/api/state");
  expect((await saved.json()).settings.cycleStart).toBe("2025-12-08");
  await retry.click();
  await expect(streak).toContainText("59 ngày");
  await expect(retry).toHaveCount(0);
  expect(attempts).toBe(2);
});
