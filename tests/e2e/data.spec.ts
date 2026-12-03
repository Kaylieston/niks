import type { APIRequestContext } from "@playwright/test";
import type { HistoryData, State } from "../../lib/types";
import { dateKey } from "../../lib/dates";
import { test, expect } from "./fixtures";

async function readState(request: APIRequestContext): Promise<Omit<State, keyof HistoryData>> {
  const response = await request.get("/api/state");
  await expect(response).toBeOK();
  return response.json();
}

test("invalid replacements preserve the entire routine and explicit empty steps clear it", async ({ dashboard }) => {
  const request = dashboard.request;
  const headers = await mutationHeaders(dashboard);
  const target = { scope: "face", week: "A", dayIndex: 0, key: "am" };
  const steps = async () => (await readState(request)).routines.face.A[0].sections.find((s) => s.key === target.key)?.steps;
  const before = await steps();
  expect(before?.length).toBeGreaterThan(0);
  for (const invalid of [{}, { steps: null }, { steps: [{ p: before![0].p }, { n: "missing product" }] }]) {
    const response = await request.put("/api/routine/section", { headers, data: { ...target, ...invalid } });
    expect(response.status()).toBe(400);
  }
  expect(await steps()).toEqual(before);
  await expect(await request.put("/api/routine/section", { headers, data: { ...target, steps: [] } })).toBeOK();
  expect(await steps()).toEqual([]);
});

test("settings reject malformed profiles while preserving the saved profile", async ({ dashboard }) => {
  const request = dashboard.request;
  const headers = await mutationHeaders(dashboard);
  const skinProfile = { type: "dry", concerns: ["acne"], sensitivities: ["acids"], updated: dateKey() };
  await expect(await request.put("/api/settings", { headers, data: { skinProfile } })).toBeOK();
  const invalid = await request.put("/api/settings", { headers, data: { skinProfile: { ...skinProfile, sensitivities: {} } } });
  expect(invalid.status()).toBe(400);
  expect((await readState(request)).settings.skinProfile).toEqual(skinProfile);
});

test("checks, mood and skin entries can each be removed twice", async ({ dashboard }) => {
  const request = dashboard.request;
  const headers = await mutationHeaders(dashboard);
  const date = dateKey();
  const productId = (await readState(request)).products[0].id;
  const check = { productId, date, sectionKey: "am", scope: "face" };
  await expect(await request.post("/api/checks", { headers, data: { ...check, done: true } })).toBeOK();
  await expect(await request.put("/api/mood", { headers, data: { date, mood: "happy" } })).toBeOK();
  await expect(await request.put("/api/skin", { headers, data: { date, tags: ["calm"] } })).toBeOK();
  const history = async (): Promise<HistoryData> => {
    const response = await request.get("/api/history", { headers, params: { day: date } });
    await expect(response).toBeOK();
    return response.json();
  };
  const before = await history();
  expect(before.checks[date]?.[`face:am:${productId}`]).toBe(true);
  expect(before.moods[date]?.mood).toBe("happy");
  expect(before.skin[date]?.tags).toEqual(["calm"]);

  for (let i = 0; i < 2; i++) {
    await expect(await request.post("/api/checks", { headers, data: { ...check, done: false } })).toBeOK();
    await expect(await request.delete("/api/mood", { headers, params: { date } })).toBeOK();
    await expect(await request.delete("/api/skin", { headers, params: { date } })).toBeOK();
  }
  const after = await history();
  expect(after.checks[date]?.[`face:am:${productId}`]).toBeUndefined();
  expect(after.moods[date]).toBeUndefined();
  expect(after.skin[date]).toBeUndefined();
});


async function mutationHeaders(page: import("@playwright/test").Page) {
  const response = await page.request.get("/api/state");
  const state = await response.json();
  return { origin: new URL(page.url()).origin, "x-niks-account": state.user.id as string };
}
