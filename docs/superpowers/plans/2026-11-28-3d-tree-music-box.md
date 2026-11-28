# Interactive 3D Christmas Tree (Three.js) & Christmas Music Box Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the Advent Storybook tree to a lazy-loaded, finger-spinnable 3D Three.js Christmas Tree with 25 raycasted ornaments, spiraling fairy lights, snow, and a Day 25 Star of Bethlehem, plus add a 5-carol polyphonic Web Audio Christmas Music Box scoped to Advent by default with a Settings toggle for app-wide playback.

**Architecture:** Share a single lazy iOS-safe `AudioContext` from `lib/chimes.ts` across all chimes and the lookahead polyphonic scheduler in `lib/music-box.ts`. Keep pure 3D spiral layout math in `lib/advent-3d.ts` (unit-tested in Node) and dynamically `import("three")` inside `components/AdventTree3D.tsx` so initial bundle size stays untouched while iPhone 16 Pro OLED gets crisp 3D depth, touch inertia, and clean WebGL disposal.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, `three` (lazy-loaded), Web Audio API, plain CSS (`app/christmas.css`), `node:test` via `tsx --test`.

**Spec:** [2026-11-28-3d-tree-music-box-design.md](file:///Users/vuonghuynh/Sources/niks/docs/superpowers/specs/2026-11-28-3d-tree-music-box-design.md)

## Global Constraints

- Only new dependency: `three` (+ `@types/three`), loaded strictly via dynamic `import("three")` inside `components/AdventTree3D.tsx`.
- Zero Prisma/DB schema changes, zero new API routes, zero external audio/model/texture files.
- Local branch `feat/guided-ritual` (local commit only, no push / no PR).
- Bilingual VI/EN everywhere; music box never autoplays on load; auto-pauses when hidden/locked or closing Advent (when scope is `"advent"`).
- Bump `public/sw.js` from `niks-v7` to `niks-v8` (and relax `tests/ritual.test.ts` SW regex to `/niks-v[7-9]\d*/`).

## Review Focus

- **WebGL resource disposal & context loss:** Closing `AdventModal` or losing WebGL context must cancel rAF, dispose all geometries/materials/textures/renderer, and fall back gracefully to 2D `AdventTreeSvg` without throwing. (Pinned in Task 3.)
- **No scroll hijacking on iPhone:** Canvas uses `touch-action: pan-y` and distinguishes horizontal drag (`> 8px`) from ornament tap (`<= 8px`) so vertical scrolling inside `AdventModal` remains effortless. (Pinned in Task 3.)
- **Explicit Play while muted & single AudioContext:** Tapping Play on the Music Box explicitly unmutes global sound (`setSoundEnabled(true)`), primes iOS audio synchronously, and uses the shared `AudioContext` from `lib/chimes.ts` with smooth gain fade-in/out. (Pinned in Task 2.)
- **Pause rAF & audio on background / modal close:** `document.visibilitychange` (`hidden`) pauses both the 3D rAF loop and the music box; closing `AdventModal` pauses the music box ONLY when `musicScope === "advent"`. (Pinned in Task 2 & Task 4.)
- **3D ornament spacing & raycast accuracy:** All 25 3D ornament coordinates sit cleanly outside the pine cone surface with generous separation and Day 25 at the treetop star. (Pinned in Task 1 tests.)

---

### Task 1: Pure 3D Tree Layout (`lib/advent-3d.ts`) & Polyphonic Music Box Engine (`lib/music-box.ts`)

**Files:**
- Modify: `lib/chimes.ts` (export `getSharedAudioContext`, `playCelestaTone`)
- Create: `lib/advent-3d.ts`
- Create: `lib/music-box.ts`
- Create: `tests/music-3d.test.ts`

**Interfaces:**
- Produces (`lib/chimes.ts`):
  - `export function getSharedAudioContext(): AudioContext | null`
  - `export function playCelestaTone(ctx: AudioContext, freq: number, delaySec?: number, peak?: number, dur?: number, destination?: AudioNode): void`
- Produces (`lib/advent-3d.ts`):
  - `export type Ornament3DSlot = { day: number; x: number; y: number; z: number; color: number; emissive: number; shape: "sphere" | "star" | "diamond" };`
  - `export function advent3DPositions(): Ornament3DSlot[]`
- Produces (`lib/music-box.ts`):
  - `export type MusicScope = "advent" | "everywhere";`
  - `export const MUSIC_SCOPE_KEY = "niks-music-scope";`
  - `export type CarolNote = { midi: number[]; beats: number };`
  - `export type Carol = { id: string; titleVi: string; titleEn: string; bpm: number; notes: CarolNote[] };`
  - `export const CAROLS: readonly Carol[]` (5 public-domain carols)
  - `export function midiToHz(midi: number): number`
  - `export function getMusicScope(): MusicScope`
  - `export function setMusicScope(scope: MusicScope): void`
  - `export const musicBox` singleton (`start`, `pause`, `toggle`, `nextCarol`, `prevCarol`, `selectCarol`, `getSnapshot`, `subscribe`)
  - `export function useMusicBox()`

- [ ] **Step 1: Write unit tests in `tests/music-3d.test.ts`**
  Cover: `advent3DPositions()` (25 unique days, Day 25 at peak `(0, yTop, 0)`, radial & 3D separation `>= 0.25`), `CAROLS` (5 carols with valid MIDI notes & positive beats, bilingual titles), `midiToHz(69) === 440` & `midiToHz(60) ≈ 261.63`, `getMusicScope()` default `"advent"`, and SSR-safe no-op on `musicBox.start()` / `pause()` / `nextCarol()`.
- [ ] **Step 2: Export shared AudioContext helpers in `lib/chimes.ts`, implement `lib/advent-3d.ts` and `lib/music-box.ts`**
- [ ] **Step 3: Run tests**
  `./node_modules/.bin/tsx --test tests/music-3d.test.ts`

---

### Task 2: Interactive Three.js 3D Christmas Tree (`components/AdventTree3D.tsx`)

**Files:**
- Create: `components/AdventTree3D.tsx`

**Interfaces:**
- Consumes: `lib/advent-3d.ts`, `lib/advent-logic.ts`, `lib/i18n.tsx`.
- Produces (`components/AdventTree3D.tsx`):
  - `export function AdventTree3D({ currentDay, openedSet, glowDays, onSelectDay, fallback }: { currentDay: number; openedSet: Set<number>; glowDays: Set<number>; onSelectDay: (day: number) => void; fallback: React.ReactNode })`

- [ ] **Step 1: Implement `components/AdventTree3D.tsx`**
  - Dynamically `import("three")` inside `useEffect` (skipping WebGL & rendering `fallback` if `prefers-reduced-motion: reduce` or WebGL fails / `webglcontextlost`).
  - Build sculpted 6-tier pine tree with organic scalloped lower rims & snow-frosted vertex coloring, snowy mound base + wooden trunk, helical champagne-gold `TubeGeometry` garland, 60 additive-glow breathing fairy lights, 120 drifting 3D snow/stardust particles, sculpted 3D Star of Bethlehem topper with rotating light halo when Day 25 is opened, and 25 glossy/beacon/pinpoint ornament meshes + invisible hit-spheres.
  - Smooth horizontal touch/mouse drag spin with velocity inertia (`touch-action: pan-y`) + gentle idle auto-rotation + tap raycasting (`<= 8px` move) to call `onSelectDay(day)`.
  - Reactive prop sync (updating opened/unlocked/glowing ornaments & Day 25 star rays without recreating the WebGL renderer!).
  - Full GPU disposal on unmount and rAF pause when `document.visibilityState === "hidden"`.

---

### Task 3: Wire 3D Tree, Music Box Strip, Settings Scope Toggle, Styles & SW `niks-v8`

**Files:**
- Modify: `components/Advent.tsx`
- Modify: `components/NiksApp.tsx`
- Modify: `app/christmas.css`
- Modify: `public/sw.js`
- Modify: `tests/ritual.test.ts`
- Modify: `tests/music-3d.test.ts`

- [ ] **Step 1: Upgrade `components/Advent.tsx`**
  - Mount `<AdventTree3D />` inside `AdventModal` (with `AdventTreeSvg` as automatic fallback + subtle `3D / 2D` toggle pill in the tree stage corner, keeping `AdventWreathSvg` 5 candles right below!).
  - Add warm **Music Box Strip** (`▶ / ❚❚`, current bilingual carol title, `⏭` next carol) right below the tree stage.
  - When `AdventModal` closes, if `musicScope === "advent"`, call `musicBox.pause()`.
  - Sync `AdventModal`'s header mute button with `musicBox.pause()` when muted.
- [ ] **Step 2: Upgrade `components/NiksApp.tsx`**
  - Track `musicScope` state (initialized from `getMusicScope()`, updated via `setMusicScope`).
  - In `SettingsPanel` Holiday card (when `xmas` is true): add `"Hộp nhạc Giáng Sinh" / "Christmas music box"` segmented control (`"Trong Mùa Vọng" / "Advent only"` vs `"Khắp ứng dụng" / "Everywhere"`).
  - In `TodayView` header (when `xmas && musicScope === "everywhere"`): show compact `.iconbtn.xmas-musicbtn` (`🎵`, pulsing softly when playing) toggling `musicBox.toggle()` and showing current carol toast!
  - Auto-pause `musicBox` if Christmas mode is turned off.
- [ ] **Step 3: Style `.advent-3d-wrap`, `.advent-3d-toggle`, `.advent-3d-hint`, `.music-strip`, and `.xmas-musicbtn` in `app/christmas.css`** (with `prefers-reduced-motion: reduce` overrides).
- [ ] **Step 4: Bump `public/sw.js` to `niks-v8`, relax `tests/ritual.test.ts` SW regex to `/niks-v[7-9]\d*/`, add contract tests to `tests/music-3d.test.ts`**.
- [ ] **Step 5: Run full verification (`tsx --test`, `tsc --noEmit`, `npm run build`), dispatch a fresh code reviewer, fix any findings, re-verify, and commit locally on `feat/guided-ritual` (NO push, NO PR)**.
