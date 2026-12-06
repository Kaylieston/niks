import type { Page } from "@playwright/test";
import { dateKey, dayIndex, parseKey, weekOf } from "../../lib/dates";
import { GOOD_DAY } from "../../lib/habits";
import type { Scope } from "../../lib/defaults";
import type { HistoryData, State } from "../../lib/types";
import { disposablePrisma, expect } from "./fixtures";

export const startupTime = new Date("2026-12-06T01:30:00Z");
export const startupDay = "2026-12-06";
export const startupTimezone = "Asia/Ho_Chi_Minh";
export const startupNetwork = {
  offline: false,
  latency: 150,
  downloadThroughput: 1_600_000 / 8,
  uploadThroughput: 750_000 / 8,
};
export const startupCpuThrottle = 4;
const cycleStart = "2025-12-01";
const scopes: Scope[] = ["face", "hair", "body"];

export async function seedStartupChecks(page: Page, days: number, todayBelowThreshold = false) {
  const response = await page.request.get("/api/state");
  await expect(response).toBeOK();
  const state: Omit<State, keyof HistoryData> = await response.json();
  const userId = state.user.id;

  function plannedChecks(daysAgo: number) {
    const day = parseKey(startupDay);
    day.setDate(day.getDate() - daysAgo);
    const date = dateKey(day);
    const week = weekOf(day, cycleStart);
    return scopes.flatMap((scope) =>
      state.routines[scope][week][dayIndex(day)].sections.flatMap((section) =>
        section.steps.map(({ p }) => ({ userId, date, scope, sectionKey: section.key, productId: p })),
      ),
    );
  }

  const today = plannedChecks(0);
  const remainingCheck = today[0];
  const rows = Array.from({ length: days }, (_, index) => {
    if (index === 0 && todayBelowThreshold) {
      return today.slice(1, Math.ceil(today.length * GOOD_DAY));
    }
    return plannedChecks(index);
  }).flat();
  const db = disposablePrisma();
  try {
    await db.setting.update({ where: { userId_key: { userId, key: "cycleStart" } }, data: { value: cycleStart } });
    if (rows.length) await db.check.createMany({ data: rows });
  } finally {
    await db.$disconnect();
  }
  return {
    userId,
    checkCount: rows.length,
    remainingProduct: state.products.find((product) => product.id === remainingCheck.productId)!.name,
  };
}
