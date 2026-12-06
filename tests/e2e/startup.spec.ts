import { disposablePrisma, expect, test } from "./fixtures";
import { seedStartupChecks, startupCpuThrottle, startupNetwork, startupTime, startupTimezone } from "./startup-fixture";

test.use({ timezoneId: startupTimezone });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(startupTime);
});

test("Today preserves a long streak and recalculates it after a routine check", async ({ dashboard: page }) => {
  const { remainingProduct } = await seedStartupChecks(page, 60, true);
  await page.reload();

  const streak = page.getByRole("button", { name: /Chuỗi ngày/ });
  await expect(streak).toContainText("59 ngày");
  await page.getByRole("button", { name: "Làm tiếp", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Lịch trình", exact: true })).toBeVisible();

  const [saved] = await Promise.all([
    page.waitForResponse((response) => new URL(response.url()).pathname === "/api/checks" && response.request().method() === "POST"),
    page.getByRole("button", { name: `Đánh dấu đã dùng ${remainingProduct}`, exact: true }).click(),
  ]);
  expect(saved.ok()).toBe(true);

  await page.evaluate(() => window.scrollTo(0, 0));
  const today = page.getByRole("navigation").getByRole("button", { name: "Hôm nay", exact: true });
  await expect(today).toBeInViewport();
  await today.click();
  await expect(streak).toContainText("60 ngày");
  await page.reload();
  await expect(streak).toContainText("60 ngày");
});

test("older history is fetched on demand and other tabs show their content", async ({ dashboard: page }) => {
  const { userId } = await seedStartupChecks(page, 0);
  const oldDate = "2026-09-01";
  const oldNote = "Saved mood from September";
  const db = disposablePrisma();
  try {
    await db.moodEntry.create({ data: { userId, date: oldDate, mood: "happy", note: oldNote } });
  } finally {
    await db.$disconnect();
  }
  const olderPages: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    const cursor = url.searchParams.get("before");
    if (url.pathname === "/api/history" && cursor) olderPages.push(cursor);
  });

  await page.reload();
  await expect(page.getByRole("heading", { name: "Hi Reviewer", exact: true })).toBeVisible();
  expect(olderPages).toEqual([]);

  const nav = page.getByRole("navigation");
  await nav.getByRole("button", { name: "Cảm xúc", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Cảm xúc", exact: true })).toBeVisible();
  expect(olderPages).toEqual([]);
  await page.locator('input[type="date"]').fill(oldDate);
  await expect(page.getByPlaceholder("Ghi chú ngắn (không bắt buộc)")).toHaveValue(oldNote);
  expect(olderPages.length).toBeGreaterThan(0);

  await nav.getByRole("button", { name: "Tiến độ", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tiến độ", exact: true })).toBeVisible();
  await nav.getByRole("button", { name: "Tủ đồ", exact: true }).click();
  await expect(page.getByRole("searchbox", { name: "Tìm sản phẩm", exact: true })).toBeVisible();
});

test("the Advent calendar keeps the glow on completed routine days", async ({ dashboard: page }) => {
  const { userId } = await seedStartupChecks(page, 2);
  const db = disposablePrisma();
  try {
    await db.setting.create({ data: { userId, key: "adventOpened", value: JSON.stringify({ 2026: [5, 6] }) } });
  } finally {
    await db.$disconnect();
  }
  await page.goto("/?xmas=1");
  await page.getByRole("button", { name: /Ngắm cây thông & 25 cửa/ }).click();
  const calendar = page.getByRole("dialog", { name: "Lịch Mùa Vọng", exact: true });
  await expect(calendar).toBeVisible();
  await calendar.getByRole("button", { name: "Ngày 5 tháng 12 — đã mở", exact: true }).click();
  await expect(calendar.getByText(/Hoàn thành ≥80% routine/)).toBeVisible();
});

test("downloads each feature tab on its first visit", async ({ dashboard: page }, info) => {
  if (info.project.name === "mobile-android") {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", startupNetwork);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: startupCpuThrottle });
  }
  const scripts = new Set<string>();
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin === new URL(page.url()).origin && url.pathname.startsWith("/_next/static/") && url.pathname.endsWith(".js")) {
      scripts.add(url.pathname);
    }
  });
  const nav = page.getByRole("navigation");
  const tabs = [
    { name: "Lịch trình", open: () => page.getByRole("button", { name: "Bắt đầu", exact: true }).click() },
    { name: "Tủ đồ", open: () => nav.getByRole("button", { name: "Tủ đồ", exact: true }).click() },
    { name: "Cảm xúc", open: () => nav.getByRole("button", { name: "Cảm xúc", exact: true }).click() },
    { name: "Tiến độ", open: () => nav.getByRole("button", { name: "Tiến độ", exact: true }).click() },
  ];

  for (const tab of tabs) {
    const previous = new Set(scripts);
    await tab.open();
    await expect(page.getByRole("heading", { name: tab.name, exact: true })).toBeVisible();
    expect([...scripts].filter((path) => !previous.has(path)), `${tab.name} loads a new JavaScript chunk`).not.toHaveLength(0);
    if (tab.name === "Lịch trình") {
      await expect(page.getByRole("button", { name: /Buổi sáng/, pressed: true })).toBeVisible();
    }
  }
});
