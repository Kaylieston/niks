import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  adventSeasonYear,
  adventCurrentDay,
  daysUntilAdvent,
  adventCandlesLit,
  isDayUnlocked,
  isAdventPreviewParam,
  sanitizeAdventOpened,
  mergeOpenedDays,
  mergeAdventMaps,
  adventRoutineGlowDays,
  adventStorageKey,
} from "../lib/advent-logic";
import { ADVENT_DAYS, ADVENT_WEEKS, getAdventDay } from "../lib/advent";
import { ADVENT_LETTERS, privateStateFor } from "../lib/advent-letters";
import { SILENT_NIGHT_HZ, getSoundEnabled, nextMelodyIndex, playChimeChord, playSilentNightNote, playSnowShimmer } from "../lib/chimes";
import type { State } from "../lib/types";

test("adventSeasonYear keeps December year during Jan 1-5 rollover", () => {
  assert.equal(adventSeasonYear(new Date(2026, 10, 28)), "2026"); // Nov 28, 2026
  assert.equal(adventSeasonYear(new Date(2026, 11, 15)), "2026"); // Dec 15, 2026
  assert.equal(adventSeasonYear(new Date(2027, 0, 3)), "2026");   // Jan 3, 2027 -> still 2026 season
  assert.equal(adventSeasonYear(new Date(2027, 0, 6)), "2027");   // Jan 6, 2027 -> next season
});

test("adventCurrentDay unlocks Dec 1..25, keeps 25 through Jan 5, and honors preview param", () => {
  assert.equal(adventCurrentDay(new Date(2026, 10, 28)), 0);
  assert.equal(adventCurrentDay(new Date(2026, 11, 1)), 1);
  assert.equal(adventCurrentDay(new Date(2026, 11, 14)), 14);
  assert.equal(adventCurrentDay(new Date(2026, 11, 25)), 25);
  assert.equal(adventCurrentDay(new Date(2026, 11, 31)), 25);
  assert.equal(adventCurrentDay(new Date(2027, 0, 5)), 25);
  assert.equal(adventCurrentDay(new Date(2027, 0, 6)), 0);

  // Preview override works pre-December
  assert.equal(adventCurrentDay(new Date(2026, 10, 28), "25"), 25);
  assert.equal(adventCurrentDay(new Date(2026, 10, 28), "7"), 7);

  // Malformed preview params fall back cleanly to date
  assert.equal(adventCurrentDay(new Date(2026, 10, 28), "abc"), 0);
  assert.equal(adventCurrentDay(new Date(2026, 10, 28), "0"), 0);
  assert.equal(adventCurrentDay(new Date(2026, 10, 28), "99"), 0);
  assert.equal(adventCurrentDay(new Date(2026, 11, 5), "-3"), 5);
});

test("daysUntilAdvent computes remaining days to Dec 1", () => {
  assert.equal(daysUntilAdvent(new Date(2026, 10, 28)), 3);
  assert.equal(daysUntilAdvent(new Date(2026, 10, 30)), 1);
  assert.equal(daysUntilAdvent(new Date(2026, 11, 1)), 0);
  assert.equal(daysUntilAdvent(new Date(2026, 11, 10)), 0);
});

test("adventCandlesLit lights 1..4 weekly candles plus Christ candle on Dec 25", () => {
  assert.equal(adventCandlesLit(0), 0);
  assert.equal(adventCandlesLit(1), 1);
  assert.equal(adventCandlesLit(6), 1);
  assert.equal(adventCandlesLit(7), 2);
  assert.equal(adventCandlesLit(13), 2);
  assert.equal(adventCandlesLit(14), 3);
  assert.equal(adventCandlesLit(19), 3);
  assert.equal(adventCandlesLit(20), 4);
  assert.equal(adventCandlesLit(24), 4);
  assert.equal(adventCandlesLit(25), 5);
});

test("isDayUnlocked checks 1..currentDay bounds independently of routines", () => {
  assert.equal(isDayUnlocked(1, 0), false);
  assert.equal(isDayUnlocked(1, 1), true);
  assert.equal(isDayUnlocked(2, 1), false);
  assert.equal(isDayUnlocked(25, 25), true);
  assert.equal(isDayUnlocked(0, 25), false);
  assert.equal(isDayUnlocked(26, 25), false);
});

test("sanitizeAdventOpened and mergeOpenedDays strip invalid inputs and sort deduplicated days", () => {
  assert.deepEqual(sanitizeAdventOpened(null), {});
  assert.deepEqual(sanitizeAdventOpened("bad"), {});
  assert.deepEqual(
    sanitizeAdventOpened({
      "2026": [5, 1, 5, 0, 26, -2, "7", NaN, 25],
      badYear: [1, 2],
    }),
    { "2026": [1, 5, 25] },
  );
  assert.deepEqual(mergeOpenedDays([3, 1, 99], [2, 3, 0, 24]), [1, 2, 3, 24]);
  assert.deepEqual(mergeOpenedDays(undefined, [5]), [5]);
  assert.deepEqual(
    mergeAdventMaps({ "2025": [1, 2], "2026": [1] }, { "2025": [3], "2026": [2, 25] }),
    { "2025": [1, 2, 3], "2026": [1, 2, 25] },
  );
  assert.equal(isAdventPreviewParam("25"), true);
  assert.equal(isAdventPreviewParam("1"), true);
  assert.equal(isAdventPreviewParam("0"), false);
  assert.equal(isAdventPreviewParam("26"), false);
  assert.equal(isAdventPreviewParam("abc"), false);
  assert.equal(isAdventPreviewParam(null), false);
});

test("adventRoutineGlowDays marks December days with >=80% routine completion", () => {
  const emptyWeek = Array.from({ length: 7 }, (_, i) => ({
    short: `D${i}`,
    full: `Day ${i}`,
    focus: "",
    sections: [{ key: "pm", steps: [{ p: "p1", n: "" }, { p: "p2", n: "" }] }],
  }));
  const state: State = {
    user: { id: "u1", name: "Kaylie", email: "kaylie@example.com", role: "admin" },
    settings: { cycleStart: "2026-11-30", skinProfile: null, adventOpened: {} },
    products: [],
    routines: {
      face: { A: emptyWeek, B: emptyWeek },
      hair: { A: [], B: [] },
      body: { A: [], B: [] },
    },
    checks: {
      "2026-12-01": { "face:pm:p1": true, "face:pm:p2": true }, // 100% -> glow
      "2026-12-02": { "face:pm:p1": true },                     // 50%  -> no glow
      "2026-12-25": { "face:pm:p1": true, "face:pm:p2": true }, // 100% -> glow
    },
    moods: {},
    skin: {},
  };
  const glow = adventRoutineGlowDays(state, "2026");
  assert.deepEqual([...glow].sort((a, b) => a - b), [1, 25]);
});

test("ADVENT_DAYS has 25 unique days, ornaments, valid bilingual copy, and non-overlapping tree coordinates", () => {
  assert.equal(ADVENT_DAYS.length, 25);
  const days = ADVENT_DAYS.map((d) => d.day);
  assert.deepEqual(days, Array.from({ length: 25 }, (_, i) => i + 1));

  const ornaments = new Set(ADVENT_DAYS.map((d) => d.ornament));
  assert.equal(ornaments.size, 25);

  for (const d of ADVENT_DAYS) {
    assert.ok(ADVENT_WEEKS[d.week], `Day ${d.day} has valid week`);
    assert.ok(d.refVi.trim().length > 0 && d.refEn.trim().length > 0, `Day ${d.day} refs`);
    assert.ok(d.verseVi.trim().length > 10 && d.verseEn.trim().length > 10, `Day ${d.day} verses`);
    assert.ok(d.noteVi.trim().length > 5 && d.noteEn.trim().length > 5, `Day ${d.day} notes`);
    assert.ok(d.treePos.x >= 50 && d.treePos.x <= 270, `Day ${d.day} x in bounds`);
    assert.ok(d.treePos.y >= 20 && d.treePos.y <= 224, `Day ${d.day} y in bounds`);
  }

  for (let i = 0; i < ADVENT_DAYS.length; i++) {
    for (let j = i + 1; j < ADVENT_DAYS.length; j++) {
      const a = ADVENT_DAYS[i].treePos;
      const b = ADVENT_DAYS[j].treePos;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      assert.ok(dist >= 22, `Days ${i + 1} and ${j + 1} too close (${dist.toFixed(1)}px)`);
    }
  }

  assert.equal(getAdventDay(25)?.ornament, "bethlehem");
  assert.equal(getAdventDay(99), undefined);
});

test("ADVENT_LETTERS provides bilingual Christmas Eve and Christmas Day letters", () => {
  for (const day of [24, 25]) {
    const l = ADVENT_LETTERS[day];
    assert.ok(l, `Letter for Dec ${day} exists`);
    assert.ok(l.titleVi.trim().length > 0 && l.titleEn.trim().length > 0);
    assert.ok(l.bodyVi.length >= 1 && l.bodyEn.length >= 1);
    assert.ok(l.signOffVi.trim().length > 0 && l.signOffEn.trim().length > 0);
  }
});

test("chimes Silent Night melody wraps cleanly and no-ops safely in SSR/Node", () => {
  assert.equal(SILENT_NIGHT_HZ.length, 14);
  assert.equal(nextMelodyIndex(0), 1);
  assert.equal(nextMelodyIndex(13), 0);
  assert.equal(nextMelodyIndex(-5), 0);
  assert.equal(getSoundEnabled(), true);
  assert.doesNotThrow(() => {
    playSilentNightNote(0);
    playSilentNightNote(19);
    playChimeChord();
    playSnowShimmer();
  });
});

test("static contracts: Postgres setting merge, SW cache bump, modal toast z-index, and reduced-motion coverage", () => {
  const settingsRoute = fs.readFileSync(path.join(process.cwd(), "app/api/settings/route.ts"), "utf8");
  assert.match(settingsRoute, /"adventOpened"/);
  assert.match(settingsRoute, /mergeAdventMaps/);

  const sw = fs.readFileSync(path.join(process.cwd(), "public/sw.js"), "utf8");
  assert.match(sw, /niks-v(?:[6-9]|\d{2,})/);

  const css = fs.readFileSync(path.join(process.cwd(), "app/christmas.css"), "utf8");
  assert.match(css, /body\[data-theme="xmas"\]\s+\.toast\s*\{[^}]*z-index:\s*80/);
  const rmIdx = css.indexOf("@media (prefers-reduced-motion: reduce)");
  assert.ok(rmIdx > 0, "prefers-reduced-motion block exists");
  const rmBlock = css.slice(rmIdx);
  assert.match(rmBlock, /\.xmas-flurry/);
  assert.match(rmBlock, /\.xmas-bulb/);
  assert.match(rmBlock, /\.advent-flame/);
  assert.match(rmBlock, /\.wax-sparks/);
});

test("multi-user Advent privacy: personal letters hide completely for non-admins and localStorage key is user-scoped", () => {
  const kaylie = { id: "kaylie-account", name: "Kaylie", email: "kaylie@example.test", role: "admin" };
  assert.equal(privateStateFor(kaylie, kaylie.id).canMigrateLegacyPhotos, true);
  assert.equal(privateStateFor(kaylie, "").canMigrateLegacyPhotos, false);
  assert.equal(privateStateFor(kaylie, "another-id").canMigrateLegacyPhotos, false);
  const guest = privateStateFor({ ...kaylie, role: "user" }, kaylie.id);
  assert.equal(guest.canMigrateLegacyPhotos, false);
  assert.equal(guest.personalLetters, undefined);
  assert.equal(privateStateFor(kaylie, kaylie.id).personalLetters, ADVENT_LETTERS);

  assert.equal(adventStorageKey("user-1"), "niks-advent-opened:user-1");
  assert.notEqual(adventStorageKey("user-1"), adventStorageKey("user-2"));
});
