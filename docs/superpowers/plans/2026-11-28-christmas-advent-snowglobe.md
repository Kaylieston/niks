# Christian Advent Calendar & Interactive Snowglobe Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a 25-day bilingual Christian Advent Storybook (with Postgres `Setting` persistence, 25 collectible inline SVG ornaments hanging on an interactive tree, and wax-sealed Dec 24/25 personal letters) plus interactive music-box fairy lights, shake-to-snowglobe flurry, and tappable village chimney smoke to Niks's Christmas mode.

**Architecture:** Persist opened Advent days per holiday season in the existing Postgres `Setting` key-value table (`key = "adventOpened"`) via `PUT /api/settings`, mirrored to `localStorage` for instant optimistic loads and offline safety. Keep all Advent data, editable personal letters, pure unlock logic, and Web Audio *Silent Night* chime synthesis in small focused `lib/` modules, and render the Advent Card, full-screen Storybook Modal, and interactive Garland/Snowglobe strictly under `xmas === true`.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Prisma 6 (`Setting` table, zero migrations), plain CSS (`app/christmas.css`), inline SVGs, Web Audio API, `node:test` via `tsx --test`.

**Spec:** [2026-11-28-christmas-advent-snowglobe-design.md](file:///Users/vuonghuynh/Sources/niks/docs/superpowers/specs/2026-11-28-christmas-advent-snowglobe-design.md)

## Global Constraints

- Zero new npm dependencies, zero Prisma schema migrations, zero new API routes, zero external audio/image assets.
- All new UI, listeners, and CSS are strictly scoped to Christmas mode (`xmas === true` / `body[data-theme="xmas"]`).
- Bilingual VI/EN everywhere via `useI18n()`.
- Music-box audio never autoplays — only fires on explicit user tap/shake and respects `"niks-xmas-sound"` mute state.
- All continuous/burst animations use GPU-composited `transform`/`opacity` and degrade cleanly under `prefers-reduced-motion: reduce`.
- Bump `public/sw.js` cache from `niks-v5` to `niks-v6`.

## Review Focus

- **Jan 1–5 keepsake year rollover:** On Jan 2, 2027, `adventSeasonYear` must resolve to `"2026"` (not `"2027"`) and `adventCurrentDay` must return `25` so Kaylie's December tree stays intact through New Year. (Pinned in Task 1 tests.)
- **Malformed `adventOpened` payloads or `?advent=` query strings:** Invalid JSON in `Setting`/`localStorage`, negative/out-of-range days (`0`, `26`, `NaN`), or non-numeric `?advent=abc` must never crash or unlock invalid doors. (Pinned in Task 1 tests.)
- **Offline / SSR safety for Web Audio & `DeviceMotionEvent`:** Calling chime functions in Node tests or browsers without `AudioContext` / `DeviceMotionEvent.requestPermission` must no-op cleanly without throwing. (Pinned in Task 3 tests.)
- **Garland tap targets blocking header buttons:** `.xmas-garland` must remain `pointer-events: none` with `pointer-events: auto` ONLY on the 6 `.xmas-bulb-hit` buttons confined above `.top` (`height <= 50px`), so tapping the logo, snowglobe, or settings button is never intercepted. (Pinned in Task 4 & Task 5.)
- **Reduced motion & routine-sparkle isolation:** Under `prefers-reduced-motion: reduce`, flurry particles, bulb sway, and candle flicker disable cleanly; days with skipped routines still unlock Bible verses and simply omit the golden halo. (Pinned in Task 1 & Task 5 tests.)

---

### Task 1: Postgres `Setting` Persistence & Pure Advent Logic

**Files:**
- Modify: `app/api/settings/route.ts:4-15`
- Modify: `lib/state.ts:6-35`
- Modify: `lib/types.ts:10-12`
- Create: `lib/advent-logic.ts`
- Create: `tests/advent.test.ts`

**Interfaces:**
- Consumes: `GOOD_DAY`, `dayStat` from `lib/habits.ts`; `State` from `lib/types.ts`.
- Produces (`lib/advent-logic.ts`):
  - `export type AdventOpenedMap = Record<string, number[]>;`
  - `export const ADVENT_STORAGE_KEY = "niks-advent-opened";`
  - `export function adventSeasonYear(now?: Date): string`
  - `export function adventCurrentDay(now?: Date, previewParam?: string | null): number`
  - `export function daysUntilAdvent(now?: Date): number`
  - `export function adventCandlesLit(day: number): 0 | 1 | 2 | 3 | 4 | 5`
  - `export function isDayUnlocked(day: number, currentDay: number): boolean`
  - `export function sanitizeAdventOpened(raw: unknown): AdventOpenedMap`
  - `export function mergeOpenedDays(a: number[] | undefined, b: number[] | undefined): number[]`
  - `export function adventRoutineGlowDays(state: State, seasonYear: string): Set<number>`
- Produces (`lib/types.ts` & `lib/state.ts`):
  - `settings.adventOpened: Record<string, number[]>` on `AppState` and `State` (defaults `{}`).

- [ ] **Step 1: Write failing tests in `tests/advent.test.ts`**
  Cover:
  - `adventSeasonYear`: Dec 15 2026 → `"2026"`, Jan 3 2027 → `"2026"`, Nov 28 2026 → `"2026"`.
  - `adventCurrentDay`: Nov 28 2026 → `0`; Dec 1 2026 → `1`; Dec 25 2026 → `25`; Dec 29 2026 → `25`; Jan 5 2027 → `25`; Jan 6 2027 → `0`; preview `?advent=25` on Nov 28 → `25`; invalid `?advent=abc`, `?advent=0`, `?advent=99` fall back to date logic.
  - `daysUntilAdvent`: Nov 28 2026 → `3`; Dec 1 2026 → `0`.
  - `adventCandlesLit`: `0→0`, `1→1`, `6→1`, `7→2`, `13→2`, `14→3`, `19→3`, `20→4`, `24→4`, `25→5`.
  - `sanitizeAdventOpened` & `mergeOpenedDays`: strips invalid days (`0`, `26`, `-1`, `"x"`), deduplicates and sorts ascending, handles `null`/non-object input safely.
  - `adventRoutineGlowDays`: returns only December days where `planned > 0 && ratio >= GOOD_DAY`, while `isDayUnlocked` never depends on routine completion.

- [ ] **Step 2: Run test to verify failure**
  Run: `./node_modules/.bin/tsx --test tests/advent.test.ts`
  Expected: FAIL (`Cannot find module '../lib/advent-logic'`).

- [ ] **Step 3: Implement `lib/advent-logic.ts` and wire `adventOpened` into `app/api/settings/route.ts`, `lib/state.ts`, and `lib/types.ts`**
  - In `app/api/settings/route.ts`: stringify `body.adventOpened` if object, add `"adventOpened"` to allowlist (`["cycleStart", "skinProfile", "adventOpened"]`).
  - In `lib/state.ts`: default `adventOpened: {}`, parse `row.key === "adventOpened"` with `sanitizeAdventOpened(JSON.parse(row.value))` inside `try/catch`.
  - In `lib/types.ts`: add `adventOpened?: Record<string, number[]>` (or non-optional `Record<string, number[]>`) on `State["settings"]`.

- [ ] **Step 4: Run tests to verify pass**
  Run: `./node_modules/.bin/tsx --test tests/advent.test.ts tests/theme.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add app/api/settings/route.ts lib/state.ts lib/types.ts lib/advent-logic.ts tests/advent.test.ts
  git commit -m "feat(advent): add Postgres Setting persistence and pure Advent unlock logic"
  ```

---

### Task 2: 25-Day Christian Advent Content & Editable Personal Letters

**Files:**
- Create: `lib/advent.ts`
- Create: `lib/advent-letters.ts`
- Modify: `tests/advent.test.ts`

**Interfaces:**
- Consumes: none.
- Produces (`lib/advent.ts`):
  - `export type AdventWeek = 1 | 2 | 3 | 4 | 5;`
  - `export type OrnamentKey = "candle" | "star" | "dove" | "angel" | "wreath" | "lantern" | "bell" | "manger" | "heart" | "crown" | "snowflake" | "pine" | "scroll" | "cocoa" | "olive" | "shepherd" | "music" | "chalet" | "moonstar" | "ribbon" | "gift" | "catstar" | "gingerbread" | "evecandle" | "bethlehem";`
  - `export type AdventDay = { day: number; week: AdventWeek; ornament: OrnamentKey; refVi: string; refEn: string; verseVi: string; verseEn: string; noteVi: string; noteEn: string; treePos: { x: number; y: number } };`
  - `export const ADVENT_WEEKS: Record<AdventWeek, { vi: string; en: string; color: string }>` (1=Hope, 2=Peace, 3=Joy/Gaudete rose, 4=Love, 5=Christmas)
  - `export const ADVENT_DAYS: AdventDay[]` (25 entries, days 1..25)
  - `export function getAdventDay(day: number): AdventDay | undefined`
- Produces (`lib/advent-letters.ts`):
  - `export type PersonalLetter = { day: number; sealLabelVi: string; sealLabelEn: string; titleVi: string; titleEn: string; bodyVi: string[]; bodyEn: string[]; signOffVi: string; signOffEn: string };`
  - `export const ADVENT_LETTERS: Record<number, PersonalLetter>` (entries for `24` and `25` with clear header comment instructing how to edit before merging).

- [ ] **Step 1: Add data-integrity tests to `tests/advent.test.ts`**
  Assert:
  - `ADVENT_DAYS.length === 25`, days strictly `1..25`.
  - All 25 `ornament` keys are unique.
  - Every day has non-empty `refVi`, `refEn`, `verseVi`, `verseEn`, `noteVi`, `noteEn`, valid `week` matching `1..5`, and `treePos` inside `x ∈ [50, 270]`, `y ∈ [22, 224]` with no two ornaments closer than `18px`.
  - `ADVENT_LETTERS[24]` and `ADVENT_LETTERS[25]` both exist with non-empty bilingual titles, bodies, and sign-offs.

- [ ] **Step 2: Run test to verify failure**
  Run: `./node_modules/.bin/tsx --test tests/advent.test.ts`
  Expected: FAIL (`Cannot find module '../lib/advent'`).

- [ ] **Step 3: Create `lib/advent.ts` and `lib/advent-letters.ts`**
  - Author 25 authentic, gentle bilingual Christian Advent verses across Hope (1–6), Peace (7–13), Joy (14–19), Love (20–24), and Christmas Day / Star of Bethlehem (25), with well-spaced triangular Christmas tree coordinates (`viewBox="0 0 320 260"`, Day 25 at treetop `{ x: 160, y: 24 }`).
  - Author `lib/advent-letters.ts` with warm, tasteful placeholder letters for Dec 24 & Dec 25 and a prominent top comment banner explaining how to personalize them before merging.

- [ ] **Step 4: Run tests to verify pass**
  Run: `./node_modules/.bin/tsx --test tests/advent.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add lib/advent.ts lib/advent-letters.ts tests/advent.test.ts
  git commit -m "feat(advent): add 25-day bilingual Christian Advent verses and editable letters"
  ```

---

### Task 3: Web Audio *Silent Night* Chimes & Interactive Garland / Snowglobe / Cabin

**Files:**
- Create: `lib/chimes.ts`
- Modify: `components/Christmas.tsx`
- Modify: `tests/advent.test.ts`

**Interfaces:**
- Consumes: `haptic` from `lib/haptics.ts`.
- Produces (`lib/chimes.ts`):
  - `export const SOUND_STORAGE_KEY = "niks-xmas-sound";`
  - `export const SILENT_NIGHT_HZ: readonly number[]` (14 notes: G4, A4, G4, E4, G4, A4, G4, E4, D5, D5, B4, C5, C5, G4)
  - `export function getSoundEnabled(): boolean`
  - `export function setSoundEnabled(on: boolean): void`
  - `export function nextMelodyIndex(current: number): number`
  - `export function playSilentNightNote(stepIndex: number): void`
  - `export function playChimeChord(): void`
  - `export function playSnowShimmer(): void`
- Produces (`components/Christmas.tsx` updated prop signatures):
  - `GarlandCanopy({ burst?: number }: { burst?: number })` — renders 6 accessible `.xmas-bulb-hit` `<button>` hit-targets over each bulb; tapping sways & brightens that bulb, calls `haptic("light")`, and plays `playSilentNightNote`.
  - `Snowfall({ burst?: number }: { burst?: number })` — when `burst` is active (within 3.5s), renders an extra 24-particle `.xmas-flurry` swirling snow + golden star burst layer.
  - `ChristmasVillageArt({ tone }: { tone: "am" | "pm" })` — tapping the cozy cabin toggles a 2s `smokeBurst` + warm window brighten with `haptic("light")`.

- [ ] **Step 1: Add chime logic & SSR-safety tests to `tests/advent.test.ts`**
  Assert:
  - `SILENT_NIGHT_HZ.length === 14`.
  - `nextMelodyIndex(0) === 1` and `nextMelodyIndex(13) === 0`.
  - Calling `playSilentNightNote(0)`, `playChimeChord()`, and `playSnowShimmer()` in Node (no `window` / `AudioContext`) does not throw.
  - `getSoundEnabled()` defaults to `true` when `localStorage` is unavailable.

- [ ] **Step 2: Run test to verify failure**
  Run: `./node_modules/.bin/tsx --test tests/advent.test.ts`
  Expected: FAIL (`Cannot find module '../lib/chimes'`).

- [ ] **Step 3: Implement `lib/chimes.ts` and upgrade `components/Christmas.tsx`**
  - In `lib/chimes.ts`: lazily initialize a single `AudioContext` (supporting `webkitAudioContext`), resume if suspended, synthesize warm celesta/music-box envelope (triangle fundamental + soft 2× sine harmonic, 8ms attack, 1.1s exponential decay, low comfortable gain `0.11`). Short-circuit silently if `!getSoundEnabled()` or `AudioContext` unavailable.
  - In `components/Christmas.tsx`:
    - `GarlandCanopy`: render 6 `<button className="xmas-bulb-hit" type="button">` aligned to bulb percentages (`left: ${b.x / 3.9}%`), keep container `pointer-events: none`, trigger per-bulb sway state & `playSilentNightNote`, add `.burst` glow class while snowglobe flurry is active.
    - `Snowfall`: render 24 `.flurry-flake` elements keyed by `burst` when `burst > 0`.
    - `ChristmasVillageArt`: add interactive cabin `<g role="button" tabIndex={0}>` (or overlay button) that triggers 2.2s `.cabin-burst` extra chimney smoke & window glow.

- [ ] **Step 4: Run tests to verify pass**
  Run: `./node_modules/.bin/tsx --test tests/advent.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add lib/chimes.ts components/Christmas.tsx tests/advent.test.ts
  git commit -m "feat(xmas): add Silent Night music-box chimes and interactive garland, snowglobe, and cabin"
  ```

---

### Task 4: Christian Advent Storybook UI (`components/Advent.tsx`) & Styles (`app/christmas.css`)

**Files:**
- Create: `components/Advent.tsx`
- Modify: `app/christmas.css`

**Interfaces:**
- Consumes: `lib/advent-logic.ts`, `lib/advent.ts`, `lib/advent-letters.ts`, `lib/chimes.ts`, `lib/haptics.ts`, `lib/i18n.tsx`.
- Produces (`components/Advent.tsx`):
  - `export function AdventWreathSvg({ lit }: { lit: 0 | 1 | 2 | 3 | 4 | 5 })`
  - `export function AdventOrnamentSvg({ kind, size }: { kind: OrnamentKey; size?: number })`
  - `export function AdventCard({ currentDay, daysLeft, openedDays, onOpen }: { currentDay: number; daysLeft: number; openedDays: number[]; onOpen: (initialDay?: number) => void })`
  - `export function AdventModal({ open, initialDay, currentDay, openedDays, glowDays, onOpenDay, onClose, toast }: { open: boolean; initialDay: number | null; currentDay: number; openedDays: number[]; glowDays: Set<number>; onOpenDay: (day: number) => void; onClose: () => void; toast: (m: string) => void })`

- [ ] **Step 1: Build `components/Advent.tsx`**
  - `AdventWreathSvg`: 5 Advent candles (purple/violet Hope & Peace, rose Gaudete Joy, violet Love, taller center white-gold Christ candle) with gentle flickering flame animations on lit candles.
  - `AdventOrnamentSvg`: clean, storybook-styled inline SVG artwork for all 25 `OrnamentKey` values in the warm pine/crimson/champagne-gold/cream palette.
  - `AdventCard`: compact Today card showing `AdventWreathSvg`, current Advent week theme, countdown state (`currentDay === 0`), pulsing gold CTA when today's door is ready, or opened progress count (`X/25`) + button to view the tree.
  - `AdventModal`: full-viewport midnight-pine storybook dialog (`role="dialog"`, Escape closes, sound mute toggle in header) featuring:
    1. Interactive `AdventTreeSvg` (`viewBox="0 0 320 260"`) with golden garland, 5 base candles, 25 branch slots (hanging `AdventOrnamentSvg` for opened days, golden halo for `glowDays`, radiant Bethlehem Star beam when Day 25 is opened, clickable to view any opened day).
    2. 4-column grid for Days 1–24 + full-width golden **Day 25 · Christmas Day** banner tile with locked / ready / opened states.
    3. Keepsake Reveal Card overlay (day badge, week theme, large ornament, bilingual Bible verse + reference, Niks blessing, prev/next opened-day navigation).
    4. `WaxSealLetter` embedded inside Keepsake Reveal when `ADVENT_LETTERS[day]` exists (Days 24 & 25): folded parchment envelope + crimson wax seal button; tapping breaks seal with `playChimeChord()` + `haptic("success")` + gold sparkles to unfold the personal letter.

- [ ] **Step 2: Add Advent & Interactive Snowglobe styles to `app/christmas.css`**
  - Style `.advent-card`, `.advent-modal`, `.advent-tree-stage`, `.advent-grid`, `.advent-door` (`.is-locked`, `.is-ready`, `.is-opened`, `.is-day25`), `.advent-reveal`, `.wax-envelope`, `.wax-seal`, `.letter-paper`.
  - Style `.xmas-bulb-hit` (strictly confined to top 50px, `pointer-events: auto`), `.xmas-bulb.sway` (`bulbSway`), `.xmas-flurry` + `.flurry-flake` (`flurrySwirl`), `.xmas-snowbtn`, `.xmas-village .cabin-hit` + `.cabin-burst`.
  - Add full `prefers-reduced-motion: reduce` overrides disabling flurry motion, bulb sway, candle flicker, shimmer, and card flip animations.

- [ ] **Step 3: Type-check `components/Advent.tsx`**
  Run: `./node_modules/.bin/tsc --noEmit`
  Expected: 0 errors.

- [ ] **Step 4: Commit**
  ```bash
  git add components/Advent.tsx app/christmas.css
  git commit -m "feat(advent): add Christian Advent storybook modal, 25 ornaments, wax-sealed letters, and styles"
  ```

---

### Task 5: Wire Advent & Snowglobe into `NiksApp.tsx`, Bump SW Cache, & Verify All

**Files:**
- Modify: `components/NiksApp.tsx`
- Modify: `public/sw.js`
- Modify: `tests/advent.test.ts`

**Interfaces:**
- Consumes: `lib/advent-logic.ts`, `lib/chimes.ts`, `components/Advent.tsx`, `components/Christmas.tsx`.
- Produces: Complete end-to-end integration in `App` & `TodayView`.

- [ ] **Step 1: Wire `useSnowglobe`, `AdventCard`, `AdventModal`, and Postgres + localStorage `adventOpened` sync into `components/NiksApp.tsx`**
  - Add `useSnowglobe(enabled, onTrigger)` hook:
    - Manages `burst` timestamp (auto-clears after 3500ms) and `devicemotion` shake listener (acceleration magnitude delta > `18`, 4s cooldown).
    - Exposes `shake()` which triggers flurry + `haptic("medium")` + `playSnowShimmer()`, and requests `DeviceMotionEvent.requestPermission()` on iOS Safari if present (silently ignoring denial).
  - Read `?advent=` URL query parameter once on mount for pre-December preview (`/?xmas=1&advent=25`).
  - Hydrate opened Advent days by merging `state.settings.adventOpened?.[seasonYear]` with `localStorage` (`ADVENT_STORAGE_KEY`); on opening a door:
    - Update local state & `localStorage` immediately (optimistic).
    - Persist merged map via `fetch("/api/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ adventOpened: nextMap }) })` (silent catch if offline — local copy stays intact and merges on next open).
  - Render snowglobe button (`.iconbtn.xmas-snowbtn`) next to Settings gear in `TodayView` header when `xmas === true`.
  - Render `<AdventCard />` directly below `.hero` on `TodayView` when `xmas === true`, opening `<AdventModal />`.
  - Pass `burst` to `<GarlandCanopy burst={snow.burst} />` and `<Snowfall burst={snow.burst} />`.

- [ ] **Step 2: Bump `public/sw.js` cache to `niks-v6`**
  - Update `const CACHE = "niks-v5";` → `const CACHE = "niks-v6";`.

- [ ] **Step 3: Add static contract tests in `tests/advent.test.ts`**
  - Verify `public/sw.js` contains `niks-v6`.
  - Verify `app/christmas.css` includes `prefers-reduced-motion` rules covering `.xmas-flurry`, `.xmas-bulb`, and `.advent-flame`.
  - Verify `app/api/settings/route.ts` allows `"adventOpened"`.

- [ ] **Step 4: Run full verification suite**
  Run: `./node_modules/.bin/tsx --test tests/theme.test.ts tests/advent.test.ts && ./node_modules/.bin/tsc --noEmit && npm run build`
  Expected: All tests pass, 0 TypeScript errors, Next.js production build succeeds cleanly.

- [ ] **Step 5: Commit**
  ```bash
  git add components/NiksApp.tsx public/sw.js tests/advent.test.ts docs/superpowers/specs/2026-11-28-christmas-advent-snowglobe-design.md docs/superpowers/plans/2026-11-28-christmas-advent-snowglobe.md
  git commit -m "feat(xmas): wire Christian Advent storybook and interactive snowglobe into Niks"
  ```
