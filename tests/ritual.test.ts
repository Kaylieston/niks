import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  planRitualStep,
  estimateRitualMinutes,
  firstUncheckedIndex,
  formatRitualTime,
  clampRitualSeconds,
} from "../lib/ritual";
import { playRitualBell } from "../lib/chimes";
import type { Product, Step } from "../lib/types";

const prod = (over: Partial<Product>): Product => ({
  id: "p1",
  scope: "face",
  group: "Serum",
  name: "Test Product",
  note: "",
  status: "active",
  openedAt: "",
  paoMonths: 0,
  ingredients: "",
  ...over,
});

test("planRitualStep selects smart durations and cat props across all skincare/hair/body roles", () => {
  // Sheet mask & hair mask
  assert.deepEqual(
    { s: planRitualStep(prod({ group: "Mặt nạ", name: "Mặt nạ Wonjin" }), "pm").seconds, p: planRitualStep(prod({ group: "Mặt nạ", name: "Mặt nạ Wonjin" }), "pm").prop },
    { s: 900, p: "mask" },
  );
  assert.deepEqual(
    { s: planRitualStep(prod({ scope: "hair", group: "Ủ tóc", name: "Bơ ủ tóc Mielle" }), "am").seconds, p: planRitualStep(prod({ scope: "hair", group: "Ủ tóc", name: "Bơ ủ tóc Mielle" }), "am").prop },
    { s: 600, p: "mask" },
  );
  assert.equal(planRitualStep(prod({ scope: "hair", group: "Dầu dưỡng", name: "Dầu hoa hồng ủ chân tóc" }), "am").seconds, 600);

  // Warm-water rinse vs full cleanser vs micellar vs exfoliant
  assert.equal(planRitualStep(prod({ group: "Sữa rửa mặt", name: "Rửa mặt nhẹ bằng nước ấm" }), "am").seconds, 30);
  const cleanser = planRitualStep(prod({ group: "Sữa rửa mặt", name: "Sữa rửa mặt Dermacos" }), "pm");
  assert.equal(cleanser.seconds, 60);
  assert.equal(cleanser.prop, "bubbles");
  assert.equal(planRitualStep(prod({ group: "Tẩy trang", name: "Bioderma" }), "pm").seconds, 45);
  assert.equal(planRitualStep(prod({ group: "Tẩy da chết", name: "Civasan" }), "pm").seconds, 45);

  // Actives: Retinoid (120s), BHA/AHA/Azelaic (120s), Vitamin C (90s)
  const ret = planRitualStep(prod({ group: "Active (acid / retinoid)", name: "Adapalene Differin 0.1%" }), "pm");
  assert.equal(ret.seconds, 120);
  assert.equal(ret.prop, "active");
  assert.equal(planRitualStep(prod({ group: "Active (acid / retinoid)", name: "Toner BHA 2%" }), "pm").seconds, 120);
  assert.equal(planRitualStep(prod({ group: "Serum", name: "Serum Vitamin C — Cocoon Nghệ C22" }), "am").seconds, 90);

  // Sunscreen, Toner, Moisturiser (AM cream vs PM nightcap), Serum, and deleted/undefined fallback
  const spf = planRitualStep(prod({ group: "Chống nắng", name: "Kem chống nắng SPF 50" }), "am");
  assert.equal(spf.seconds, 45);
  assert.equal(spf.prop, "sun");

  const toner = planRitualStep(prod({ group: "Toner", name: "Toner Cocoon Sen" }), "am");
  assert.equal(toner.seconds, 30);
  assert.equal(toner.prop, "mist");

  assert.equal(planRitualStep(prod({ group: "Kem dưỡng / Gel", name: "Gel Cream" }), "am").prop, "cream");
  assert.equal(planRitualStep(prod({ group: "Kem dưỡng / Gel", name: "Night Cream" }), "pm").prop, "nightcap");

  const serum = planRitualStep(prod({ group: "Serum", name: "Centella Skin1004" }), "pm");
  assert.equal(serum.seconds, 45);
  assert.equal(serum.prop, "serum");

  const missing = planRitualStep(undefined, "pm");
  assert.equal(missing.seconds, 45);
  assert.equal(missing.prop, "serum");
  assert.ok(missing.cueVi.length > 0 && missing.cueEn.length > 0);
});

test("estimateRitualMinutes, firstUncheckedIndex, formatRitualTime, and clampRitualSeconds work cleanly", () => {
  const byId: Record<string, Product> = {
    a: prod({ id: "a", group: "Sữa rửa mặt", name: "Dermacos" }), // 60s
    b: prod({ id: "b", group: "Toner", name: "Sen" }),            // 30s
    c: prod({ id: "c", group: "Active (acid / retinoid)", name: "Adapalene" }), // 120s
    d: prod({ id: "d", group: "Kem dưỡng / Gel", name: "Night" }), // 45s
  };
  const steps: Step[] = [{ p: "a", n: "" }, { p: "b", n: "" }, { p: "c", n: "" }, { p: "d", n: "" }];
  assert.equal(estimateRitualMinutes(steps, byId, "pm"), 4); // 255s -> 4 min
  assert.equal(estimateRitualMinutes([], byId, "pm"), 0);

  assert.equal(firstUncheckedIndex(steps, (id) => id === "a" || id === "b"), 2);
  assert.equal(firstUncheckedIndex(steps, () => true), 0);
  assert.equal(firstUncheckedIndex([], () => false), 0);

  assert.equal(formatRitualTime(0), "00:00");
  assert.equal(formatRitualTime(-10), "00:00");
  assert.equal(formatRitualTime(5), "00:05");
  assert.equal(formatRitualTime(60), "01:00");
  assert.equal(formatRitualTime(905), "15:05");

  assert.equal(clampRitualSeconds(5), 15);
  assert.equal(clampRitualSeconds(90), 90);
  assert.equal(clampRitualSeconds(9999), 1800);
});

test("playRitualBell is SSR-safe and Mascot avoids overlapping nightcap with festive Santa hat", () => {
  assert.doesNotThrow(() => playRitualBell());
  const mascot = fs.readFileSync(path.join(process.cwd(), "components/Mascot.tsx"), "utf8");
  assert.match(mascot, /!festive && ritualProp === "nightcap"/);
});

test("static contracts: SW cache niks-v7, hero clearance, target cleanup, and reduced-motion ritual coverage", () => {
  const sw = fs.readFileSync(path.join(process.cwd(), "public/sw.js"), "utf8");
  assert.match(sw, /niks-v(?:[7-9]|\d{2,})/);

  const routine = fs.readFileSync(path.join(process.cwd(), "components/RoutineView.tsx"), "utf8");
  assert.match(routine, /clearTarget\(\)/);

  const css = fs.readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
  assert.match(css, /\.hero-actions\s*\{[^}]*max-width:\s*64%/);
  assert.match(css, /\.ritual-next\.is-ready\s*\{[^}]*background:\s*#3E6B42/);
  const rmIdx = css.indexOf("@media (prefers-reduced-motion: reduce)");
  assert.ok(rmIdx > 0, "globals.css reduced-motion block exists");
  const rmBlock = css.slice(rmIdx);
  assert.match(rmBlock, /\.ritual-halo/);
  assert.match(rmBlock, /\.cat-ritual-float/);
});
