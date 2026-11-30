# Guided Ritual Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a calm, full-screen Guided Ritual Companion with smart auto-detected step timers, wall-clock countdown accuracy, Screen Wake Lock, 8 Niks cat ritual SVG props, and wait-for-tap completion across all routine scopes (evergreen AM/PM + Christmas theme harmony).

**Architecture:** Derive per-step duration, bilingual guidance cue, and cat accessory prop cleanly in `lib/ritual.ts` from existing `Product` metadata (`ingredientsOf`, `group`, `note`) and section tone. Render the distraction-free ritual experience in `components/RitualMode.tsx` reusing `Mascot.tsx` (extended with optional `ritualProp`), `lib/chimes.ts` (`playRitualBell`), and `RoutineView`'s existing `setDone` persistence (`POST /api/checks`).

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, plain CSS (`app/globals.css` + `app/christmas.css`), inline SVGs, Web Audio API, Screen Wake Lock API, `node:test` via `tsx --test`.

**Spec:** [2026-11-28-guided-ritual-mode-design.md](file:///Users/vuonghuynh/Sources/niks/docs/superpowers/specs/2026-11-28-guided-ritual-mode-design.md)

## Global Constraints

- Zero new npm dependencies, zero DB/Prisma schema changes, zero new API routes.
- Local branch `feat/guided-ritual` off `feat/christmas-theme`; local commits only (do not push or open PR).
- Bilingual VI/EN everywhere via `useI18n()`.
- Never auto-advance or auto-tick when a countdown finishes: gently chime/vibrate and wait for Kaylie to tap `"Done → Next"`.
- Zero overlap on Today Hero (375px iPhone SE) with `.moon` (stock) or `.xmas-hero-tree` (Christmas).
- Respect `prefers-reduced-motion: reduce`, WCAG AA contrast across AM/PM/Christmas, and bump `public/sw.js` to `niks-v7`.

## Review Focus

- **Wall-clock timer accuracy across screen lock:** Countdown must compute remaining time from an `endsAt` timestamp so locking the phone mid-mask never drifts or freezes, and must not fire `playRitualBell()` twice for the same step. (Pinned in Task 3.)
- **Deleted products in a routine:** If `steps` references a deleted product (`byId[step.p]` undefined), `planRitualStep` and `RitualMode` must degrade gracefully without crashing or blocking advancement. (Pinned in Task 1 & Task 3.)
- **Hat clash in Christmas mode:** When `festive={true}` and `ritualProp="nightcap"`, `<Cat>` must keep the festive Santa hat instead of drawing overlapping hats. (Pinned in Task 2.)
- **Wake Lock graceful failure & cleanup:** Missing `navigator.wakeLock` or rejected promises (low power mode / backgrounded tab) must never throw, and locks must release on pause, finish, close, or unmount. (Pinned in Task 3.)
- **Hero CTA clearance & small-screen modal scroll:** `.hero-actions` stays `max-width: 64%` clear of `.xmas-hero-tree`/`.moon`; `.ritual-modal` uses safe-area padding, `overscroll-behavior: contain`, and body scroll lock without top-clipping on 375×667 screens. (Pinned in Task 4.)

---

### Task 1: Pure Smart Ritual Planner (`lib/ritual.ts`) & Unit Tests

**Files:**
- Create: `lib/ritual.ts`
- Create: `tests/ritual.test.ts`

**Interfaces:**
- Consumes: `ingredientsOf` from `lib/ingredients.ts`; `Product`, `Step` from `lib/types.ts`.
- Produces (`lib/ritual.ts`):
  - `export type RitualProp = "bubbles" | "mist" | "active" | "mask" | "serum" | "cream" | "nightcap" | "sun";`
  - `export type RitualStepPlan = { seconds: number; prop: RitualProp; cueVi: string; cueEn: string };`
  - `export const MIN_RITUAL_SECONDS = 15;`
  - `export const MAX_RITUAL_SECONDS = 1800;`
  - `export function planRitualStep(product: Product | undefined, tone: "am" | "pm"): RitualStepPlan`
  - `export function estimateRitualMinutes(steps: Step[], byId: Record<string, Product>, tone: "am" | "pm"): number`
  - `export function firstUncheckedIndex(steps: Step[], isDone: (pid: string) => boolean): number`
  - `export function formatRitualTime(seconds: number): string`
  - `export function clampRitualSeconds(seconds: number): number`

- [ ] **Step 1: Write failing tests in `tests/ritual.test.ts`**
  Cover all 13 duration/prop priority rules (sheet mask 900s, hair mask 600s, warm-water rinse 30s, cleanser/shampoo 60s, micellar/exfoliant 45s, retinoid/acids 120s, vitC 90s, SPF 45s `"sun"`, toner 30s `"mist"`, PM moisturiser `"nightcap"` vs AM moisturiser `"cream"`, serum/fallback 45s `"serum"`, deleted/undefined product safe fallback), `estimateRitualMinutes`, `firstUncheckedIndex`, `formatRitualTime`, and `clampRitualSeconds`.
- [ ] **Step 2: Run test to verify fail**
  `./node_modules/.bin/tsx --test tests/ritual.test.ts`
- [ ] **Step 3: Implement `lib/ritual.ts`**
- [ ] **Step 4: Run tests to verify pass**
  `./node_modules/.bin/tsx --test tests/ritual.test.ts`

---

### Task 2: Gentle Ritual Bell Chime (`lib/chimes.ts`) & Cat Ritual Props (`components/Mascot.tsx`)

**Files:**
- Modify: `lib/chimes.ts`
- Modify: `components/Mascot.tsx`
- Modify: `tests/ritual.test.ts`

**Interfaces:**
- Consumes: `RitualProp` from `lib/ritual.ts`.
- Produces (`lib/chimes.ts`): `export function playRitualBell(): void` (warm two-note celesta chime `E5 -> B5`, honoring `getSoundEnabled()` and SSR-safe).
- Produces (`components/Mascot.tsx`): `Cat({ mood, size, festive, ritualProp }: { mood: CatMood; size?: number; festive?: boolean; ritualProp?: RitualProp })`.

- [ ] **Step 1: Add `playRitualBell` SSR-safety test and `Mascot.tsx` non-overlapping hat check to `tests/ritual.test.ts`**
- [ ] **Step 2: Add `playRitualBell()` to `lib/chimes.ts`**
- [ ] **Step 3: Add all 8 `ritualProp` SVG accessory layers to `components/Mascot.tsx`** (`bubbles`, `mist`, `active`, `mask`, `serum`, `cream`, `nightcap` gated on `!festive`, `sun`).
- [ ] **Step 4: Run tests**
  `./node_modules/.bin/tsx --test tests/ritual.test.ts`

---

### Task 3: Full-Screen Ritual Companion (`components/RitualMode.tsx`) & Styles (`app/globals.css`, `app/christmas.css`)

**Files:**
- Create: `components/RitualMode.tsx`
- Modify: `app/globals.css`
- Modify: `app/christmas.css`

**Interfaces:**
- Consumes: `lib/ritual.ts`, `lib/chimes.ts`, `lib/haptics.ts`, `lib/i18n.tsx`, `lib/theme.tsx`, `components/Mascot.tsx`, `components/art.tsx`.
- Produces (`components/RitualMode.tsx`): `export function RitualMode(...)`.

- [ ] **Step 1: Implement `components/RitualMode.tsx`**
  - Opens on `firstUncheckedIndex(steps, isDone)`; step indicator dots across top; sound toggle (`🔔 / 🔕`) and Close (`✕`) button.
  - Wall-clock countdown (`endsAtRef` + `250ms` interval + `visibilitychange` instant resync) so screen lock never drifts; fires `haptic("success")` + `playRitualBell()` once when reaching `0`, enters `"done"` state, and waits for Kaylie to tap `"✓ Xong → Bước tiếp"` / `"✨ Hoàn thành nghi thức"`.
  - Controls: `−15s`, `▶ Bắt đầu / ❚❚ Tạm dừng` (also tapping the countdown ring toggles start/pause!), `+30s`, `Đặt lại`, and full-width `"✓ Xong → Bước tiếp"` button (always available even without starting timer).
  - Screen Wake Lock (`navigator.wakeLock`) acquired while `"running"` and released cleanly on pause/done/close/unmount/hide.
  - Body scroll lock, Escape to close, focus management, deleted-product guard.
- [ ] **Step 2: Add styles to `app/globals.css` (AM sunrise & PM twilight) and `app/christmas.css` (Christmas pine-gold adaptation)**
  - Include `.hero-actions`, `.hero-ritual-btn`, `.ritual-launch`, `.ritual-modal`, `.ritual-ring`, `.ritual-cat-props` micro-animations, high-contrast `:focus-visible`, and `prefers-reduced-motion: reduce`.

---

### Task 4: Wire Entry Points (`RoutineView.tsx`, `NiksApp.tsx`), Bump SW Cache (`public/sw.js`), Review & Verify

**Files:**
- Modify: `components/RoutineView.tsx`
- Modify: `components/NiksApp.tsx`
- Modify: `public/sw.js`
- Modify: `tests/ritual.test.ts`

- [ ] **Step 1: Wire `<RitualMode />` and `"✨ Bắt đầu nghi thức · ~X phút"` launch button into `components/RoutineView.tsx`** (honoring `target?.ritual` to auto-open from Today's Hero).
- [ ] **Step 2: Extend `RoutineTarget` with `ritual?: boolean` and add compact `✨` button inside `.hero-actions` in `components/NiksApp.tsx`** (only when `heroTotal > 0`).
- [ ] **Step 3: Bump `public/sw.js` cache from `niks-v6` to `niks-v7`**.
- [ ] **Step 4: Add static contract tests in `tests/ritual.test.ts`** (SW `niks-v7`, reduced-motion ritual classes, `.hero-actions` max-width clearance).
- [ ] **Step 5: Run full verification (`tsx --test`, `tsc --noEmit`, `npm run build`), run a fresh code reviewer, fix any findings, re-verify, and commit locally on `feat/guided-ritual` (NO push, NO PR)**.
