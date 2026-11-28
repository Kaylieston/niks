import test from "node:test";
import assert from "node:assert/strict";
import {
  isChristmasSeason,
  parseThemePref,
  parseXmasOverride,
  resolveChristmas,
  statusBarColor,
} from "../lib/theme-logic";

test("isChristmasSeason covers Nov 25 through Jan 5 across year boundary", () => {
  assert.equal(isChristmasSeason(new Date(2026, 10, 24)), false);
  assert.equal(isChristmasSeason(new Date(2026, 10, 25)), true);
  assert.equal(isChristmasSeason(new Date(2026, 11, 25)), true);
  assert.equal(isChristmasSeason(new Date(2026, 11, 31)), true);
  assert.equal(isChristmasSeason(new Date(2027, 0, 1)), true);
  assert.equal(isChristmasSeason(new Date(2027, 0, 5)), true);
  assert.equal(isChristmasSeason(new Date(2027, 0, 6)), false);
  assert.equal(isChristmasSeason(new Date(2026, 6, 15)), false);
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
