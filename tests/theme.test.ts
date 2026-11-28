import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  isChristmasSeason,
  nextSecretThemePref,
  parseThemePref,
  parseXmasOverride,
  resolveChristmas,
  shouldShowHolidaySetting,
  statusBarColor,
} from "../lib/theme-logic";
import { mascotSays } from "../lib/mascot";

test("isChristmasSeason covers Dec 1 through Jan 5 across year boundary (off before Dec)", () => {
  assert.equal(isChristmasSeason(new Date(2026, 10, 28)), false);
  assert.equal(isChristmasSeason(new Date(2026, 10, 30)), false);
  assert.equal(isChristmasSeason(new Date(2026, 11, 1)), true);
  assert.equal(isChristmasSeason(new Date(2026, 11, 25)), true);
  assert.equal(isChristmasSeason(new Date(2026, 11, 31)), true);
  assert.equal(isChristmasSeason(new Date(2027, 0, 1)), true);
  assert.equal(isChristmasSeason(new Date(2027, 0, 5)), true);
  assert.equal(isChristmasSeason(new Date(2027, 0, 6)), false);
  assert.equal(isChristmasSeason(new Date(2026, 6, 15)), false);
});

test("shouldShowHolidaySetting stays hidden before Dec unless unlocked, and shows in Dec", () => {
  const nov = new Date(2026, 10, 28);
  const dec = new Date(2026, 11, 5);
  assert.equal(shouldShowHolidaySetting("auto", null, nov), false);
  assert.equal(shouldShowHolidaySetting("off", null, nov), false);
  assert.equal(shouldShowHolidaySetting("xmas", null, nov), true);
  assert.equal(shouldShowHolidaySetting("auto", true, nov), true);
  assert.equal(shouldShowHolidaySetting("auto", null, dec), true);
  assert.equal(shouldShowHolidaySetting("off", null, dec), true);
});

test("nextSecretThemePref toggles between xmas and off", () => {
  assert.equal(nextSecretThemePref(false), "xmas");
  assert.equal(nextSecretThemePref(true), "off");
});

test("parseThemePref falls back safely to auto for invalid or missing values", () => {
  assert.equal(parseThemePref("xmas"), "xmas");
  assert.equal(parseThemePref("off"), "off");
  assert.equal(parseThemePref("auto"), "auto");
  assert.equal(parseThemePref(null), "auto");
  assert.equal(parseThemePref("garbage"), "auto");
});

test("parseXmasOverride handles ?xmas=1, ?xmas=0, and ignores others", () => {
  assert.equal(parseXmasOverride("?xmas=1"), true);
  assert.equal(parseXmasOverride("?sky=pm&xmas=0"), false);
  assert.equal(parseXmasOverride("?sky=pm"), null);
  assert.equal(parseXmasOverride("?xmas=maybe"), null);
});

test("resolveChristmas prioritizes URL override over saved pref and date", () => {
  const summer = new Date(2026, 6, 15);
  const dec = new Date(2026, 11, 20);
  assert.equal(resolveChristmas("off", true, summer), true);
  assert.equal(resolveChristmas("xmas", false, dec), false);
  assert.equal(resolveChristmas("auto", null, dec), true);
  assert.equal(resolveChristmas("auto", null, summer), false);
  assert.equal(resolveChristmas("xmas", null, summer), true);
  assert.equal(resolveChristmas("off", null, dec), false);
});

test("statusBarColor returns pine canopy colors in xmas mode and stock sky colors when off", () => {
  assert.equal(statusBarColor("am", true), "#1F4A3C");
  assert.equal(statusBarColor("day", true), "#1F4A3C");
  assert.equal(statusBarColor("pm", true), "#122B23");
  assert.equal(statusBarColor("am", false), "#FCE1D4");
  assert.equal(statusBarColor("day", false), "#FFF7E6");
  assert.equal(statusBarColor("pm", false), "#1E2A3A");
});

test("mascotSays returns seasonal VI/EN holiday lines when festive is true while preserving mood priority", () => {
  const cheer = mascotSays({ hour: 20, streak: 7, todayRatio: 0.9, sectionDone: true, yesterdayMissed: false, celebrate: true, festive: true });
  const cheerStock = mascotSays({ hour: 20, streak: 7, todayRatio: 0.9, sectionDone: true, yesterdayMissed: false, celebrate: true, festive: false });
  assert.equal(cheer.mood, "cheer");
  assert.notEqual(cheer.vi, cheerStock.vi);
  assert.notEqual(cheer.en, cheerStock.en);

  const sleepy = mascotSays({ hour: 23, streak: 2, todayRatio: 0.4, sectionDone: false, yesterdayMissed: false, festive: true });
  assert.equal(sleepy.mood, "sleepy");
  assert.ok(sleepy.vi.length > 0 && sleepy.en.length > 0);

  const happy = mascotSays({ hour: 19, streak: 5, todayRatio: 0.5, sectionDone: true, yesterdayMissed: false, festive: true });
  assert.equal(happy.mood, "happy");

  const nudge = mascotSays({ hour: 10, streak: 0, todayRatio: 0, sectionDone: false, yesterdayMissed: true, festive: true });
  assert.equal(nudge.mood, "nudge");

  const stockDefault = mascotSays({ hour: 9, streak: 0, todayRatio: 0, sectionDone: false, yesterdayMissed: false });
  assert.equal(stockDefault.vi, "Chào buổi sáng! Bắt đầu routine cùng Niks nhé.");
});

const xmasCss = () => fs.readFileSync(path.join(process.cwd(), "app/christmas.css"), "utf8");

test("christmas.css overrides .glass !important on Hero cycle chip for readable contrast", () => {
  const css = xmasCss();
  assert.match(css, /body\[data-theme="xmas"\]\s+\.hero\s+\.chip\.glass\s*\{[^}]*background:[^;]*!important/);
});

test("christmas.css ensures readable light text on Schedule Editor .sw-edit and .sw-swap buttons", () => {
  const css = xmasCss();
  assert.match(css, /body\[data-theme="xmas"\]\s+\.sw-edit[\s\S]*?\.sw-swap\s*\{[^}]*color:\s*(var\(--cream\)|#FFFBF4)\s*!important/);
});

test("christmas.css ensures readable light icon on Shelf .add-tile .add-ic crimson tile", () => {
  const css = xmasCss();
  assert.match(css, /body\[data-theme="xmas"\]\s+\.add-tile\s+\.add-ic\s*\{[^}]*color:\s*(#FFFBF4|var\(--cream\))/);
});

test("christmas.css lightens Mood .section-head, Shelf .empty, and primary pills in Evening Twilight pm mode", () => {
  const css = xmasCss();
  assert.match(css, /body\[data-theme="xmas"\]\[data-sky="pm"\]:not\(\[data-tab="progress"\]\)\s+\.view\s*>\s*\.section-head/);
  assert.match(css, /body\[data-theme="xmas"\]\[data-sky="pm"\]:not\(\[data-tab="progress"\]\)\s+\.view\s*>\s*\.empty/);
  assert.match(css, /body\[data-theme="xmas"\]\[data-sky="pm"\]:not\(\[data-tab="progress"\]\)\s+\.view\s*>\s*\.top\s+\.pill/);
});

test("christmas.css hides .boop-sparks completely under prefers-reduced-motion", () => {
  const css = xmasCss();
  const rm = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(rm, /\.boop-sparks\s*\{[^}]*display:\s*none\s*!important/);
});

test("RoutineView renders HolidayCatAvatar marker on the candy-cane trail in Christmas mode", () => {
  const src = fs.readFileSync(path.join(process.cwd(), "components/RoutineView.tsx"), "utf8");
  assert.match(src, /HolidayCatAvatar/);
  assert.match(src, /xmas\s*\?\s*\(?\s*<HolidayCatAvatar/);
});
