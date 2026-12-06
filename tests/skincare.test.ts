import test from "node:test";
import assert from "node:assert/strict";
import { isDateKey, isDayIndex, isProductStatus, isScope, isWeek } from "../lib/api-utils";
import { dateKey, dayIndex, parseKey, weekOf } from "../lib/dates";
import { dayStat, daysBetween, productUse, quarterOf, streak } from "../lib/habits";
import { amWarnings, clashWith, findClashes, guessIngredients, ingredientsOf } from "../lib/ingredients";
import { insights } from "../lib/insights";
import { pickTonight } from "../lib/tonight";
import type { Day, Product, State } from "../lib/types";

const mkProd = (overrides: Partial<Product> & Pick<Product, "id" | "group" | "name">): Product => ({
  scope: "face",
  note: "",
  status: "active",
  openedAt: "",
  paoMonths: 0,
  ingredients: "",
  ...overrides,
});

const mkState = (partial?: Partial<State>): State => {
  const emptyWeek: Day[] = Array.from({ length: 7 }, (_, i) => ({
    short: `D${i}`,
    full: `Day ${i}`,
    focus: "",
    sections: [],
  }));
  return {
    user: { id: "u1", name: "Kaylie", email: "kaylie@example.com", role: "admin" },
    settings: { cycleStart: "2026-11-30", skinProfile: null, adventOpened: {} },
    products: [],
    routines: {
      face: { A: emptyWeek, B: emptyWeek },
      hair: { A: emptyWeek, B: emptyWeek },
      body: { A: emptyWeek, B: emptyWeek },
    },
    checks: {},
    moods: {},
    skin: {},
    ...partial,
  };
};

test("dates: dateKey, parseKey, dayIndex, and weekOf handle A/B alternation across boundaries", () => {
  const mon = new Date(2026, 10, 30); // Mon Nov 30, 2026
  assert.equal(dateKey(mon), "2026-11-30");
  assert.equal(dayIndex(mon), 0);
  assert.equal(dayIndex(new Date(2026, 11, 6)), 6); // Sun Dec 6, 2026

  assert.equal(weekOf(parseKey("2026-11-30"), "2026-11-30"), "A");
  assert.equal(weekOf(parseKey("2026-12-06"), "2026-11-30"), "A");
  assert.equal(weekOf(parseKey("2026-12-07"), "2026-11-30"), "B");
  assert.equal(weekOf(parseKey("2026-12-14"), "2026-11-30"), "A");
  // Previous week before cycleStart alternates cleanly to B
  assert.equal(weekOf(parseKey("2026-11-29"), "2026-11-30"), "B");
});

test("ingredients: auto-guess separates strong actives (name only) from gentle ones and detects clashes", () => {
  const differin = mkProd({ id: "p1", group: "Active (acid / retinoid)", name: "Adapalene Differin 0.1%" });
  const bha = mkProd({ id: "p2", group: "Active (acid / retinoid)", name: "Toner BHA 2%" });
  const vitc = mkProd({ id: "p3", group: "Serum", name: "Serum Vitamin C", note: "Sáng" });
  const nightRepair = mkProd({
    id: "p4",
    group: "Serum",
    name: "Night Repair Serum",
    note: "Đêm dùng Azelaic — làm dịu",
  });
  const plain = mkProd({ id: "p5", group: "Toner", name: "Toner BHA 2%", ingredients: "none" });

  assert.deepEqual(guessIngredients(differin), ["retinoid"]);
  assert.deepEqual(guessIngredients(bha), ["bha"]);
  // Strong active mentioned only in note must NOT be misattributed to this product
  assert.ok(!guessIngredients(nightRepair).includes("azelaic"));
  assert.ok(guessIngredients(nightRepair).includes("soothing"));
  assert.deepEqual(ingredientsOf(plain), []);

  const clashes = findClashes([vitc, differin, bha]);
  assert.ok(clashes.length >= 2);
  // "avoid" (retinoid + bha) sorts before "caution" (retinoid + vitc)
  assert.equal(clashes[0].rule.level, "avoid");
  assert.ok(clashWith(differin, [bha])?.rule.level === "avoid");
  assert.deepEqual(amWarnings([vitc, differin]).map((p) => p.id), ["p1"]);
});

test("tonight: pickTonight adapts to irritated skin, dry skin, post-active rest, and sensitivities", () => {
  const remover = mkProd({ id: "r1", group: "Tẩy trang", name: "Micellar" });
  const cleanser = mkProd({ id: "c1", group: "Sữa rửa mặt", name: "Gentle Cleanser" });
  const soothingToner = mkProd({ id: "t1", group: "Toner", name: "Centella Toner" });
  const bha = mkProd({ id: "a1", group: "Active (acid / retinoid)", name: "BHA 2%" });
  const retinoid = mkProd({ id: "a2", group: "Active (acid / retinoid)", name: "Differin 0.1%" });
  const cicaSerum = mkProd({ id: "s1", group: "Serum", name: "Cica Restoring Serum" });
  const richCream = mkProd({ id: "m1", group: "Kem dưỡng / Gel", name: "Ceramide Night Repair Cream" });
  const spf = mkProd({ id: "sp1", group: "Chống nắng", name: "SPF 50" });

  const products = [remover, cleanser, soothingToner, bha, retinoid, cicaSerum, richCream, spf];

  // Irritated skin -> soothe mode, excludes all strong actives & sunscreen
  const irritatedState = mkState({
    products,
    skin: { "2026-12-05": { tags: ["red", "sensitive"], note: "" } },
  });
  const irritated = pickTonight(irritatedState, "2026-12-05");
  assert.equal(irritated.mode, "soothe");
  assert.ok(!irritated.picks.some((x) => x.p.id === "a1" || x.p.id === "a2" || x.p.id === "sp1"));
  assert.ok(irritated.picks.some((x) => x.p.id === "s1"));

  // Acne without irritation -> picks BHA
  const acneState = mkState({
    products,
    skin: { "2026-12-05": { tags: ["acne"], note: "" } },
  });
  const acne = pickTonight(acneState, "2026-12-05");
  assert.equal(acne.mode, "clear");
  assert.ok(acne.picks.some((x) => x.p.id === "a1"));

  // Used retinoid last night -> rest tonight
  const restState = mkState({
    products,
    checks: { "2026-12-04": { "face:pm:a2": true } },
  });
  const rest = pickTonight(restState, "2026-12-05");
  assert.equal(rest.mode, "rest");
  assert.equal(rest.restAfter?.id, "a2");
  assert.ok(!rest.picks.some((x) => x.p.id === "a1" || x.p.id === "a2"));
});

test("habits: dayStat, daysBetween, productUse, and quarterOf compute accurately", () => {
  const week: Day[] = Array.from({ length: 7 }, (_, i) => ({
    short: `D${i}`,
    full: `Day ${i}`,
    focus: "",
    sections: [{ key: "pm", steps: [{ p: "p1", n: "" }, { p: "p2", n: "" }] }],
  }));
  const state = mkState({
    routines: {
      face: { A: week, B: week },
      hair: { A: [], B: [] },
      body: { A: [], B: [] },
    },
    checks: {
      "2026-12-01": { "face:pm:p1": true, "face:pm:p2": true },
      "2026-12-02": { "face:pm:p1": true },
    },
  });

  const s1 = dayStat(state, "2026-12-01");
  assert.equal(s1.planned, 2);
  assert.equal(s1.done, 2);
  assert.equal(s1.ratio, 1);

  const keys = daysBetween(new Date(2026, 11, 1), new Date(2026, 11, 3));
  assert.deepEqual(keys, ["2026-12-01", "2026-12-02", "2026-12-03"]);
  assert.deepEqual(productUse(state, keys), { p1: 2, p2: 1 });

  const [qStart, qEnd] = quarterOf(new Date(2026, 11, 15));
  assert.equal(dateKey(qStart), "2026-10-01");
  assert.equal(dateKey(qEnd), "2026-12-31");
});

test("insights: spots breakout reduction after starting an active and formats English dates distinctly", () => {
  const bha = mkProd({ id: "bha1", group: "Active (acid / retinoid)", name: "BHA 2%" });
  const skin: State["skin"] = {};
  const checks: State["checks"] = {};
  // 6 days before starting BHA: high acne (5/6 days)
  for (let d = 1; d <= 6; d++) {
    const k = `2026-11-${String(d).padStart(2, "0")}`;
    skin[k] = { tags: d <= 5 ? ["acne"] : ["glowy"], note: "" };
  }
  // Start BHA on Nov 7; 8 days after: low acne (1/8 days)
  checks["2026-11-07"] = { "face:pm:bha1": true };
  for (let d = 7; d <= 14; d++) {
    const k = `2026-11-${String(d).padStart(2, "0")}`;
    skin[k] = { tags: d === 7 ? ["acne"] : ["glowy"], note: "" };
  }

  const res = insights(mkState({ products: [bha], skin, checks }), new Date(2026, 10, 15));
  const drop = res.list.find((i) => i.id === "start-bha-acne");
  assert.ok(drop, "expected start-bha-acne insight");
  assert.equal(drop.tone, "good");
  assert.match(drop.detailEn, /Nov 7/);
  assert.match(drop.detailVi, /7\/11/);
});

test("api-utils validators accept valid values and reject malformed inputs", () => {
  assert.equal(isScope("face"), true);
  assert.equal(isScope("nails"), false);
  assert.equal(isProductStatus("wish"), true);
  assert.equal(isProductStatus("archived"), false);
  assert.equal(isWeek("A"), true);
  assert.equal(isWeek("C"), false);
  assert.equal(isDayIndex(0), true);
  assert.equal(isDayIndex(6), true);
  assert.equal(isDayIndex(7), false);
  assert.equal(isDayIndex(1.5), false);
  assert.equal(isDateKey("2026-12-25"), true);
  assert.equal(isDateKey("25-12-2026"), false);
});

test("streak extends a recent run only across its cutoff and caps it at 400 days", () => {
  const now = new Date();
  const recentDays = Array.from({ length: 42 }, (_, index) => {
    const day = new Date(now);
    day.setDate(day.getDate() - index);
    return dateKey(day);
  });
  const week: Day[] = Array.from({ length: 7 }, () => ({
    short: "", full: "", focus: "", sections: [{ key: "am", steps: [{ p: "p1", n: "" }] }],
  }));
  const checks = Object.fromEntries(recentDays.map((key) => [key, { "face:am:p1": true }]));
  const checksFrom = recentDays[recentDays.length - 1];
  const state = {
    ...mkState({ routines: { face: { A: week, B: week }, hair: { A: [], B: [] }, body: { A: [], B: [] } }, checks }),
    streakCarry: { checksFrom, days: 359 },
  };
  assert.equal(streak(state), 400);
  assert.equal(streak({ ...state, checks: { ...checks, [recentDays[0]]: {} } }), 400);
  assert.equal(streak({ ...state, checks: { ...checks, [checksFrom]: {} } }), 41);
});

test("week parity uses calendar days when a week crosses daylight saving time", () => {
  const previous = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    assert.equal(weekOf(parseKey("2026-03-09"), "2026-03-02"), "B");
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});
