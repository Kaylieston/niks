import { PrismaClient } from "@prisma/client";
import { dateKey } from "../../lib/dates";
import type { HistoryData, State } from "../../lib/types";
import { test, expect } from "./fixtures";

test.describe("delayed check response", () => {
  test.use({ serviceWorkers: "block" });

  test("check writes retain tap order when the routine tab remounts", async ({ dashboard: page }) => {
    const nav = page.getByRole("navigation");
    const routine = nav.getByRole("button", { name: "Lịch trình" });
    await routine.click();
    const check = page.getByRole("button", { name: /^Đánh dấu đã dùng / }).first();
    const name = (await check.getAttribute("aria-label"))!.replace(/^Đánh dấu đã dùng /, "");
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const writes: boolean[] = [];
    await page.route("**/api/checks", async (route) => {
      writes.push(route.request().postDataJSON().done);
      if (writes.length === 1) await gate;
      await route.continue();
    });
    const saved = page.waitForResponse((response) => response.url().endsWith("/api/checks") && response.request().postDataJSON().done === false);
    void saved.catch(() => {});
    try {
      await check.click();
      await expect.poll(() => writes.length).toBe(1);
      await page.evaluate(() => window.scrollTo(0, 0));
      await nav.getByRole("button", { name: "Tủ đồ" }).click();
      await routine.click();
      await page.getByRole("button", { name: `Bỏ đánh dấu ${name}`, exact: true }).first().click();
      await expect(check).toHaveAttribute("aria-pressed", "false");
      expect(writes).toEqual([true]);
    } finally { release(); }
    expect((await saved).ok()).toBe(true);
    expect(writes).toEqual([true, false]);
    await page.reload();
    await routine.click();
    await expect(page.getByRole("button", { name: `Đánh dấu đã dùng ${name}`, exact: true }).first()).toHaveAttribute("aria-pressed", "false");
  });
});

test("three-year mood history keeps ordinary writes small and all-time statistics complete", async ({ dashboard: page }, info) => {
  test.setTimeout(90_000);
  const coreResponse = await page.request.get("/api/state");
  const core: State = await coreResponse.json();
  const today = new Date();
  const days = Array.from({ length: 1095 }, (_, i) => {
    const day = new Date(today);
    day.setDate(day.getDate() - i - 1);
    return dateKey(day);
  });
  const db = new PrismaClient();
  const note = "Synthetic daily fixture. ".repeat(8);
  try {
    await db.moodEntry.createMany({ data: days.map((date) => ({ userId: core.user.id, date, mood: "happy", note })) });
  } finally { await db.$disconnect(); }
  const bootResponse = await page.request.get(`/api/history?today=${dateKey()}`);
  const boot: HistoryData = await bootResponse.json();
  expect(Object.keys(boot.moods)).toHaveLength(41);
  await page.reload();
  await page.getByRole("navigation").getByRole("button", { name: "Cảm xúc" }).click();
  await page.getByRole("button", { name: "Vui", exact: true }).click();
  const requests: string[] = [];
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (path.startsWith("/api/")) requests.push(path);
  });
  const saved = page.waitForResponse((r) => r.url().endsWith("/api/mood") && r.request().method() === "PUT");
  await page.getByRole("button", { name: "Lưu cảm xúc" }).click();
  const response = await saved;
  await expect(page.getByRole("button", { name: "Cập nhật" })).toBeVisible();
  expect(requests).toEqual(["/api/mood"]);
  const moods = Object.fromEntries(days.map((k) => [k, { mood: "happy", note }]));
  moods[dateKey()] = { mood: "happy", note: "" };
  const mutationBytes = (await response.body()).byteLength;
  const fullBytes = Buffer.byteLength(JSON.stringify({ ...core, checks: {}, moods, skin: {} }));
  const metrics = {
    fixtureDays: days.length, bootHistoryBytes: (await bootResponse.body()).length,
    oldMutationRequests: 2, oldMutationBytes: mutationBytes + fullBytes,
    mutationRequests: requests.length, mutationBytes,
  };
  await info.attach("long-history-measurement", { body: JSON.stringify(metrics), contentType: "application/json" });
  console.log("Long-history fixture", JSON.stringify(metrics));
  expect(mutationBytes).toBeLessThan(fullBytes / 100);
  await page.getByRole("button", { name: "Tất cả", exact: true }).click();
  await expect(page.getByText("1096 ngày đã ghi")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("navigation").getByRole("button", { name: "Hôm nay" }).click();
  await page.getByRole("navigation").getByRole("button", { name: "Cảm xúc" }).click();
  await expect(page.getByRole("button", { name: "Cập nhật" })).toBeVisible();
});
