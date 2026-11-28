# Niks — Cozy Storybook Christmas Theme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the toggleable **Cozy Storybook Christmas** UI revamp (Direction A+) with living light & snow effects, Day/Evening Twilight lighting, bespoke festive SVG scenes across Today, Routine Journey, and Progress, and cohesive seasonal styling across all 5 tabs.

**Architecture:** Introduce a `localStorage`-backed `ThemeProvider` (`lib/theme.tsx`) paired with pure testable seasonal resolution logic (`lib/theme-logic.ts`), isolate all bespoke holiday SVG artwork in `components/Christmas.tsx`, and scope all seasonal tokens, twilight overrides, and GPU-composited animations under `body[data-theme="xmas"]` in `app/christmas.css`. Existing tabs (`NiksApp`, `RoutineView`, `ProgressView`, `Growth`, `Mascot`) conditionally layer festive art and copy without altering core state, APIs, or database schema.

**Tech Stack:** Next.js 15 (App Router), React 19, TypeScript 5.7, plain CSS (`app/christmas.css`), inline SVGs, Node 24 / `tsx --test` for unit tests.

**Spec:** `docs/superpowers/specs/2026-11-28-christmas-theme-design.md`

## Global Constraints

- **Zero new npm dependencies** and **zero Prisma/DB schema or API changes** — theme preference is device-local in `localStorage` (`"niks-theme"`).
- **Offline-first:** All seasonal art (pine garland, fairy lights, bauble hero, Snowy Village, 28-day Tree Forest, Chalet backdrop, festive header logo) must be inline SVG + CSS with no external network requests.
- **Bilingual VI / EN:** Every new user-facing string (Settings, mascot greetings, hero/trail labels, tree forest copy) must use `tr(vi, en)` / `lang` with Vietnamese default and English translation.
- **iOS Safari performance & motion safety:** Animations must use GPU-composited `transform` and `opacity` only, with all continuous animations paused/disabled under `@media (prefers-reduced-motion: reduce)`.
- **Visual QA guardrails (Spec §5.5):** Holly berries & bulbs sit strictly below `env(safe-area-inset-top)` (never behind status bar icons); Hero bauble (top-right) and miniature tree (staggered left-down) never overlap; tree/gifts sit comfortably inside the inner gold border; cottage roof sits against open sky clear of mountain peaks; step number badges are unclipped with cream halos; snow-tipped saplings use cool ice-blue (`#E4F1F5` + `#8FB0B8` stroke) over snow shelves for crisp contrast; Progress uses the exact same pine-garland canopy; bottom cards keep clear margin above the floating tab bar.

## Review Focus

1. **Year-boundary auto window (`Nov 25 – Jan 5`):** `isChristmasSeason` must return `true` on Nov 25, Dec 31, Jan 1, and Jan 5, and `false` on Nov 24 and Jan 6. *(Pinned in Task 1)*
2. **Restricted / corrupted `localStorage`:** Safari private browsing or invalid values in `localStorage["niks-theme"]` must never throw and must safely fall back to `"auto"`. *(Pinned in Task 1)*
3. **URL override (`?xmas=1` / `?xmas=0`) precedence:** Query param overrides saved preference for preview without overwriting `localStorage`, and invalid query values are ignored. *(Pinned in Task 1)*
4. **`<meta name="theme-color">` race between `useSky` and `useTheme`:** Computing `theme-color` in one combined effect from `(xmas, sky.phase)` prevents stale color overwrites when toggling either setting (`#1F4A3C` daytime xmas, `#122B23` evening xmas, stock `SKY_TOP` when off). *(Pinned in Task 1)*
5. **Non-destructive toggle to Off:** Setting `pref = "off"` or `?xmas=0` removes `data-theme="xmas"` and leaves stock Niks (cream palette, `picnic.jpg`, default `Ring`, `SceneArt`, `SkinGarden` flowers, plain `Cat`) completely unchanged. *(Pinned in Tasks 1 & 4)*

---

## File Structure

| Action | File | Responsibility |
|---|---|---|
| Create | `lib/theme-logic.ts` | Pure seasonal date window, preference + URL override resolution, and status bar `theme-color` mapping |
| Create | `lib/theme.tsx` | `ThemeProvider` & `useTheme()` React context backed by `localStorage["niks-theme"]` and `body.dataset.theme` |
| Create | `tests/theme.test.ts` | Unit tests for `lib/theme-logic.ts` and festive `mascotSays` behavior |
| Create | `components/Christmas.tsx` | All bespoke inline SVG holiday components (`GarlandCanopy`, `Snowfall`, `HolidayLogo`, `HeroChristmasArt`, `GiftRibbon`, `ChristmasVillageArt`, `GiftFinishIcon`, `ChaletBackdrop`, `HolidayCatAvatar`, `ChristmasTreeSvg`, `ChristmasParty`) |
| Create | `app/christmas.css` | All `body[data-theme="xmas"]` tokens, daytime/twilight lighting, garland glow, 2-depth snowfall, bauble sway, CTA sheen, village animations, tree forest, tab bar, Shelf/Mood cohesion, reduced-motion guard |
| Modify | `app/layout.tsx` | Import `./christmas.css` immediately after `./globals.css` |
| Modify | `components/Mascot.tsx` | Add `festive?: boolean` outfit to `Cat` and seasonal VI/EN lines to `mascotSays` |
| Modify | `components/NiksApp.tsx` | Wrap in `ThemeProvider`, sync combined `theme-color`, add Settings toggle, render canopy/snow/twilight sky, Storybook Hero, Gift-Tag tiles, boop sparkles, and `ChristmasParty` |
| Modify | `components/RoutineView.tsx` | Swap `SceneArt` for `ChristmasVillageArt`, apply candy-cane trail + Santa-cat marker + `GiftFinishIcon`, and unclipped festive step badges |
| Modify | `components/ProgressView.tsx` | Use `HolidayCatAvatar` and festive holiday header/score styling in Christmas mode |
| Modify | `components/Growth.tsx` | Render 28-Day Christmas Tree Forest (`ChristmasTreeSvg` + snow shelves + VI/EN labels) in `SkinGarden` when `xmas` is active |
| Modify | `public/sw.js` | Bump `CACHE` from `"niks-v4"` to `"niks-v5"` |

---

### Task 1: Seasonal Theme Logic, Provider & Settings Toggle

**Files:**
- Create: `lib/theme-logic.ts`
- Create: `lib/theme.tsx`
- Create: `tests/theme.test.ts`
- Modify: `components/NiksApp.tsx:1-60,269-340`

**Interfaces:**
- Consumes: `SkyPhase` (`"am" | "day" | "pm"`) from `components/NiksApp.tsx`, `useI18n` from `lib/i18n.tsx`.
- Produces:
  - `lib/theme-logic.ts`:
    - `export type ThemePref = "auto" | "xmas" | "off";`
    - `export function isChristmasSeason(d?: Date): boolean;`
    - `export function parseThemePref(raw: string | null | undefined): ThemePref;`
    - `export function parseXmasOverride(search: string): boolean | null;`
    - `export function resolveChristmas(pref: ThemePref, override: boolean | null, d?: Date): boolean;`
    - `export function statusBarColor(phase: "am" | "day" | "pm", xmas: boolean): string;`
  - `lib/theme.tsx`:
    - `export function ThemeProvider({ children }: { children: React.ReactNode }): JSX.Element;`
    - `export function useTheme(): { pref: ThemePref; setPref: (p: ThemePref) => void; xmas: boolean };`

- [ ] **Step 1: Write the failing unit tests in `tests/theme.test.ts`**

```ts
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
  assert.equal(isChristmasSeason(new Date(2026, 10, 24)), false); // Nov 24
  assert.equal(isChristmasSeason(new Date(2026, 10, 25)), true);  // Nov 25
  assert.equal(isChristmasSeason(new Date(2026, 11, 25)), true);  // Dec 25
  assert.equal(isChristmasSeason(new Date(2026, 11, 31)), true);  // Dec 31
  assert.equal(isChristmasSeason(new Date(2027, 0, 1)), true);    // Jan 1
  assert.equal(isChristmasSeason(new Date(2027, 0, 5)), true);    // Jan 5
  assert.equal(isChristmasSeason(new Date(2027, 0, 6)), false);   // Jan 6
  assert.equal(isChristmasSeason(new Date(2026, 6, 15)), false);  // Jul 15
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx tsx --test tests/theme.test.ts`  
Expected: FAIL (`Cannot find module '../lib/theme-logic'`)

- [ ] **Step 3: Implement `lib/theme-logic.ts` and `lib/theme.tsx`**

- In `lib/theme-logic.ts`: implement all 5 exported functions matching the exact signatures and values tested above.
- In `lib/theme.tsx` (`"use client"`): implement `ThemeProvider` and `useTheme()` mirroring `lib/i18n.tsx`:
  - Read `localStorage.getItem("niks-theme")` inside `try/catch` via `parseThemePref`.
  - Read `window.location.search` via `parseXmasOverride`; when `setPref(p)` is called, update `pref`, persist to `localStorage` inside `try/catch`, and clear any active URL override state in memory so manual Settings toggles take immediate effect.
  - Compute `xmas = resolveChristmas(pref, override)` and sync `document.body.dataset.theme` (`"xmas"` when true, `delete document.body.dataset.theme` when false).

- [ ] **Step 4: Wire `ThemeProvider`, unified `theme-color`, and Settings card in `components/NiksApp.tsx`**

- Wrap `<App />` in `<ThemeProvider>` inside `NiksApp` (alongside `<LangProvider>`).
- Pass `xmas` into `useSky(xmas)` so `<meta name="theme-color">` is always set from `statusBarColor(phase, xmas)` in one single `useEffect` (eliminating any race between sky and theme changes).
- In `SettingsPanel`, add the `"Giao diện lễ hội"` / `"Holiday theme"` card with a 3-button `.seg` control (`auto` = `"Tự động"` / `"Auto"`, `xmas` = `"Giáng sinh"` / `"Christmas"`, `off` = `"Tắt"` / `"Off"`) and helper line `tr("Tự động bật từ 25/11 đến 5/1.", "Turns on automatically from Nov 25 to Jan 5.")`.

- [ ] **Step 5: Run tests and TypeScript check**

Run: `npx tsx --test tests/theme.test.ts && npx tsc --noEmit`  
Expected: All 5 tests PASS, 0 TypeScript errors.

- [ ] **Step 6: Commit**

```bash
git add lib/theme-logic.ts lib/theme.tsx tests/theme.test.ts components/NiksApp.tsx
git commit -m "feat(theme): add seasonal Christmas theme provider, auto window, and settings toggle"
```

---

### Task 2: Dressed-Up Festive Cat (`Mascot.tsx`) & Bespoke Holiday SVG Library (`Christmas.tsx`)

**Files:**
- Create: `lib/mascot.ts`
- Modify: `components/Mascot.tsx`
- Create: `components/Christmas.tsx`
- Modify: `tests/theme.test.ts`

**Interfaces:**
- Consumes: `CatMood` from `lib/mascot.ts`.
- Produces:
  - `lib/mascot.ts`:
    - `export type CatMood = "happy" | "sleepy" | "cheer" | "idle" | "nudge";`
    - `export type MascotSay = { mood: CatMood; vi: string; en: string };`
    - `export const MILESTONES: number[];`
    - `export function mascotSays(opts: { hour: number; streak: number; todayRatio: number; sectionDone: boolean; yesterdayMissed: boolean; celebrate?: boolean; festive?: boolean }): MascotSay;`
  - `components/Mascot.tsx`:
    - Re-exports `CatMood`, `MascotSay`, `MILESTONES`, `mascotSays` from `@/lib/mascot` for full backward compatibility.
    - `export function Cat({ mood, size = 96, festive = false }: { mood: CatMood; size?: number; festive?: boolean }): JSX.Element;`
  - `components/Christmas.tsx`:
    - `export function GarlandCanopy(): JSX.Element;` — top evergreen pine boughs + lower-edge holly berries + 6 hanging glowing amber/ruby bulbs with breathing light halos.
    - `export function Snowfall(): JSX.Element;` — 2-depth GPU-animated snowfall + gold sparkles (`pointer-events: none`).
    - `export function HolidayLogo({ size = 44 }: { size?: number }): JSX.Element;` — inline SVG sleeping cat on golden moon in a Santa hat inside a gold-rimmed pine square.
    - `export function HeroChristmasArt({ value }: { value: number }): JSX.Element;` — top-left snow cap, double gold-foil inner border, staggered miniature lit Christmas tree + wrapped gifts (strictly inside inner border), and swaying hanging golden bauble progress ring (`0..1` value) top-right with clear separation from the tree star.
    - `export function GiftRibbon({ color }: { color: "pine" | "berry" }): JSX.Element;` — top satin ribbon strip + corner bow SVG for wrapped gift-tag mini tiles.
    - `export function ChristmasVillageArt({ tone }: { tone: "am" | "pm" }): JSX.Element;` — full snowy Christmas village (mountains far-left/right leaving open sky behind glowing cottage + rising chimney smoke, central lit Christmas tree with twinkling ornaments + star topper, snow-dusted pines, moon/sun, falling snow).
    - `export function GiftFinishIcon({ open }: { open: boolean }): JSX.Element;` — wrapped gift box icon for the end of the Routine candy-cane trail.
    - `export function ChaletBackdrop(): JSX.Element;` — snowy alpine chalet twilight gradient + mountain silhouettes + bokeh for Progress tab.
    - `export function HolidayCatAvatar({ size = 76 }: { size?: number }): JSX.Element;` — centered Santa-hat cat inside gold-rimmed circular frame (zero clipping).
    - `export function ChristmasTreeSvg({ kind, tall }: { kind: "bloom" | "bud" | "sprout" | "none" | "future" | "seed"; tall: boolean }): JSX.Element;` — miniature snowy Christmas trees for the 28-day forest (cool ice-blue `#E4F1F5` snow tips with `#8FB0B8` outline on saplings; ornaments on `bud`; tall lit tree + twinkling gold star on `bloom`).
    - `export function ChristmasParty({ seed }: { seed: number }): JSX.Element;` — celebration overlay with falling snowflakes, 4-point gold stars, and cheering festive `Cat`.

- [ ] **Step 1: Add failing unit tests for festive `mascotSays` in `tests/theme.test.ts`**

Add tests asserting `mascotSays({ ..., festive: true })`:
- Keeps `mood === "cheer"` on `celebrate: true` or milestone streak (`streak: 7, todayRatio: 0.85`) and returns seasonal holiday text (both `vi` and `en` non-empty and distinct from stock).
- Keeps `mood === "sleepy"` after 22:00 with cozy winter night copy.
- Keeps `mood === "happy"` when `sectionDone: true` and `mood === "nudge"` when `yesterdayMissed: true, streak: 0`.
- Default (`festive: false` or omitted) continues returning exact existing non-festive copy.

- [ ] **Step 2: Run tests to verify new assertions fail**

Run: `npx tsx --test tests/theme.test.ts`  
Expected: FAIL on festive `mascotSays` assertions.

- [ ] **Step 3: Update `components/Mascot.tsx`**

- Extend `Cat` with optional `festive?: boolean`: when `true`, render the knit pine-and-gold scarf + golden bell collar (on `.cat-body`) and plush crimson Santa hat with cream trim, pom-pom, and holly sprig (inside `.cat-head` so it tilts/bobs naturally with head animations across all 5 moods).
- Extend `mascotSays` with `festive?: boolean` returning warm bilingual VI/EN Christmas messages while preserving exact mood priority rules.

- [ ] **Step 4: Create `components/Christmas.tsx`**

Implement all 11 exported components with clean semantic class names (`.xmas-garland`, `.xmas-bulb`, `.xmas-snow`, `.xmas-bauble`, `.xmas-smoke`, `.xmas-win-glow`, `.xmas-twinkle`, `.xmas-ribbon`, `.xmas-chalet`, `.xmas-party`) strictly following every Visual QA guardrail in Spec §5.5.

- [ ] **Step 5: Run tests and TypeScript check**

Run: `npx tsx --test tests/theme.test.ts && npx tsc --noEmit`  
Expected: All tests PASS, 0 TypeScript errors.

- [ ] **Step 6: Commit**

```bash
git add components/Mascot.tsx components/Christmas.tsx tests/theme.test.ts
git commit -m "feat(xmas): add dressed-up Niks cat and bespoke storybook Christmas SVG components"
```

---

### Task 3: Living Christmas Stylesheet (`app/christmas.css`)

**Files:**
- Create: `app/christmas.css`
- Modify: `app/layout.tsx:1-5`

**Interfaces:**
- Consumes: `body[data-theme="xmas"]`, `body[data-sky="am"|"day"|"pm"]`, `body[data-tab="progress"]`, and class names from `components/Christmas.tsx` and `app/globals.css`.
- Produces: Complete scoped visual system + living light & snow animations imported after `globals.css`.

- [ ] **Step 1: Import `./christmas.css` in `app/layout.tsx`**

Add `import "./christmas.css";` directly below `import "./globals.css";`.

- [ ] **Step 2: Implement `app/christmas.css` scoped under `body[data-theme="xmas"]`**

Cover all design system layers from Spec §5.2–5.5:
1. **CSS Custom Properties & Daytime Eggnog Palette:** Override `--cream` (`#FDF5E6`), `--card` (`#FFFBF4`), `--cream-2` (`#F5E7D2`), `--blush` (`#B82D40`), `--blush-2` (`#FCE6EA`), `--rose` (`#A8283B`), `--sage` (`#2A5F4E`), `--sage-2` (`#E6F0EB`), `--ink` (`#2C2224`), `--muted` (`#786669`), `--line` (`#EAD8BF`).
2. **Safe-Area Top Blending & Canopy Offset:** `body[data-theme="xmas"]::before` set to `#1F4A3C` (and `#122B23` in `[data-sky="pm"]`); `.views` top padding increased by `+44px` to clear `.xmas-garland`, and bottom padding `calc(112px + env(safe-area-inset-bottom, 0px))` so bottom cards always keep generous space above the floating tab bar.
3. **Evening Twilight Mode (`body[data-theme="xmas"][data-sky="pm"]`):** Deep snowy pine sky (`#0C1E19` → `#17332A` → `#294F44`), warm cream page-level headers/labels/chips/segments, enhanced golden card shadows, and boosted fairy-light halo opacity (`1.0` + warm ambient wash) so lights really pop during evening routines.
4. **Living Light & Snow Animations (GPU-only `transform` + `opacity`):**
   - `@keyframes bulbBreathe` (staggered 3.2s–5.4s warm breathing glow on garland halos)
   - `@keyframes snowFall` & `@keyframes snowFallSlow` (2-depth diagonal drift + gentle sway across `.xmas-snow`)
   - `@keyframes baubleSway` (gentle pendulum swing on `.xmas-bauble` from top string anchor)
   - `@keyframes ctaSheen` (subtle periodic diagonal gold highlight sweep on Hero CTA pill)
   - `@keyframes boopSpark` (8 radiating snowflake/star particles when tapping the mascot)
   - `@keyframes smokeRise` & `@keyframes winFlicker` (chimney smoke & warm cottage windows in `ChristmasVillageArt`)
   - `@keyframes giftWiggle` (gentle wiggle on the Routine trail finish gift when 1 step remains)
5. **Component Overrides:**
   - `.hero`: Velvet crimson gradient (`#B22C3E` → `#751927`), gold CTA pill (`#F8DC98` → `#E5B55C`, ink `#4A121B`), high-contrast white/cream copy.
   - `.tonight`: Forest pine gradient (`#1C3E33` → `#112821`), gold hairline border.
   - `.mini`: Gift-tag ribbon framing (`overflow: hidden; position: relative; border: 1.2px solid ...`).
   - `.tabbar` & `.tab-blob`: Warm cream liquid glass with gold rim (`rgba(229, 181, 92, 0.55)`), cranberry-blush active pill with gold border, active icon/label `#A8283B`.
   - `.trail` & `.rail-done`: Candy-cane red/white striped completed rail (`repeating-linear-gradient(90deg, ...)`), gold milestone dots, `.jtick[aria-pressed="true"]` deep evergreen with gold check, unclipped `.jthumb` step badges with cream halo stroke.
   - `.garden`: Frosted pine-to-cream gradient (`#EBF3EF` → `#FAF3E6`), snow-shelf rows (`#E6DAC4`), crimson today highlight.
   - `.card`, `.sheet`, Shelf & Mood cards/chips/calendar: Subtle gold-cream border (`1px solid rgba(229, 181, 92, 0.35)`), festive active states on day strips, calendar selections, and progress charts.
6. **Reduced Motion Guard:** `@media (prefers-reduced-motion: reduce)` freezes/hides falling snow and disables bulb breathing, bauble sway, CTA sheen, smoke rise, window flicker, and gift wiggle.

- [ ] **Step 3: Verify TypeScript and Next.js CSS bundling**

Run: `npx tsc --noEmit`  
Expected: Exit code 0.

- [ ] **Step 4: Commit**

```bash
git add app/christmas.css app/layout.tsx
git commit -m "feat(xmas): add storybook Christmas tokens, twilight mode, and GPU light/snow animations"
```

---

### Task 4: Wire Festive Experience into Today, Routine Journey, and Progress Views

**Files:**
- Modify: `components/NiksApp.tsx`
- Modify: `components/RoutineView.tsx`
- Modify: `components/ProgressView.tsx`
- Modify: `components/Growth.tsx`

**Interfaces:**
- Consumes: `useTheme()` from `lib/theme.tsx`, all components from `components/Christmas.tsx`, `Cat` & `mascotSays(..., { festive })` from `components/Mascot.tsx`.
- Produces: Complete end-to-end Christmas UI across all 5 tabs when `xmas === true`, and untouched stock UI when `xmas === false`.

- [ ] **Step 1: Wire global atmosphere & Today screen in `components/NiksApp.tsx`**

- Read `const { xmas } = useTheme();` in `App` and `TodayView`.
- Render `<GarlandCanopy />` and `<Snowfall />` inside `.app` when `xmas` is true.
- When `tab === "progress"`, render `<ChaletBackdrop />` if `xmas` else `<div className="pbg" aria-hidden="true" />`.
- Replace `<div className="party">` with `<ChristmasParty seed={party} />` when `xmas && !!party`.
- In `TodayView`:
  - Render `<HolidayLogo size={44} />` in place of `<img className="logo" />` when `xmas` is true.
  - Pass `festive: xmas` to `mascotSays(...)` and `<Cat mood={say.mood} size={84} festive={xmas} />`, plus render a keyed `.boop-sparks` burst span on tap when `xmas && wiggle`.
  - Inside `.hero`: when `xmas`, render `<HeroChristmasArt value={heroTotal ? heroDone / heroTotal : 0} />` (replacing the stock `.moon` image and `.hero-ring` `Ring`) and add festive snow/star chip styling.
  - Inside the two `.mini` tiles: render `<GiftRibbon color="pine" />` on Streak and `<GiftRibbon color="berry" />` on Expiring/Wishlist when `xmas` is true.

- [ ] **Step 2: Wire Snowy Village & Candy-Cane Trail in `components/RoutineView.tsx`**

- Read `const { xmas } = useTheme();` in `Journey` (and `RoutineView`).
- In `Journey`:
  - Swap `<SceneArt tone={tone} />` for `<ChristmasVillageArt tone={tone} />` when `xmas` is true.
  - Add `.xmas-trail` class to `.trail` and `.xmas-rail` to `.rail` for candy-cane styling.
  - On the end node `.tnode.end`, when `xmas`, render `<GiftFinishIcon open={left === 0} />` and add class `wiggle` when `left === 1`.
  - Use bilingual festive encouragement when `xmas && left > 0` (`tr(\`Còn ${left} bước để mở hộp quà ${title.toLowerCase()}!\`, \`${left} step${left > 1 ? "s" : ""} left to unwrap ${title.toLowerCase()}!\`)`).

- [ ] **Step 3: Wire Progress Chalet Header, Holiday Cat Avatar & 28-Day Tree Forest**

- In `components/ProgressView.tsx`:
  - Read `const { xmas } = useTheme();`.
  - Swap `<img className="score-cat" />` for `<HolidayCatAvatar size={84} />` when `xmas` is true, and update TrendChart stroke/gradient colors to crimson `#B82D40` + gold pulse dot `#E5B55C` when `xmas` is true.
- In `components/Growth.tsx` (`SkinGarden`):
  - Read `const { xmas } = useTheme();`.
  - When `xmas` is true, render `<ChristmasTreeSvg kind={p.kind} tall={p.tall} />` instead of `<PlantSvg ... />`, and switch header/caption copy to bilingual Christmas Tree Forest strings (`"Rừng thông Giáng sinh"` / `"Christmas tree forest"`, `${grown} cây thông trong 4 tuần` / `${grown} pine tree(s) in 4 weeks`, and the glowing-star caption).

- [ ] **Step 4: Run tests and TypeScript check**

Run: `npx tsx --test tests/theme.test.ts && npx tsc --noEmit`  
Expected: All tests PASS, 0 TypeScript errors.

- [ ] **Step 5: Commit**

```bash
git add components/NiksApp.tsx components/RoutineView.tsx components/ProgressView.tsx components/Growth.tsx
git commit -m "feat(xmas): wire Christmas canopy, storybook hero, snowy village, and tree forest across views"
```

---

### Task 5: Service Worker Cache Bump & End-to-End Verification

**Files:**
- Modify: `public/sw.js:1-4`

- [ ] **Step 1: Bump PWA service worker cache version**

In `public/sw.js`, change `const CACHE = "niks-v4";` to `const CACHE = "niks-v5";` so existing installed iPhone PWAs cleanly replace cached app shells on next open.

- [ ] **Step 2: Run full test suite, typecheck, and production build**

Run: `npx tsx --test tests/theme.test.ts && npx tsc --noEmit && npm run build`  
Expected: All unit tests PASS, `tsc --noEmit` exits 0, `next build` completes with zero errors.

- [ ] **Step 3: Visually verify rendered app in mobile viewport (390×844)**

Verify all 3 modes if local DB/dev server is available (or via build inspection):
- `?xmas=1&sky=day` across Today, Routine, Progress, Shelf, Mood, Settings — confirm zero overlapping text, clear status-bar garland spacing, staggered bauble/tree, unclipped step badges, crisp snow saplings.
- `?xmas=1&sky=pm` — confirm Evening Twilight pine sky, readable snow-cream headers, intensified bulb/tree glows.
- `?xmas=0` — confirm stock Niks renders identically with zero leaked Christmas styles.

- [ ] **Step 4: Commit**

```bash
git add public/sw.js
git commit -m "chore(pwa): bump service worker cache to niks-v5 for Christmas theme release"
```
