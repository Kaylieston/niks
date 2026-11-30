# Niks — Interactive 3D Christmas Tree (Three.js) & Christmas Music Box Design

**Date:** 2026-11-28
**Branch:** `feat/guided-ritual` (local commits only; do not push or open PR)
**Target Hardware:** Optimized for iPhone 16 Pro (ProMotion OLED, crisp DPR up to 2, silky 3D touch-spin inertia), with graceful 2D fallback (`AdventTreeSvg`) when WebGL is unavailable or `prefers-reduced-motion: reduce` is active.

---

## 1. Intent & Why

Kaylie already has a 25-day Christian Advent Storybook and interactive snowglobe. Upgrading the Advent Tree to a **gorgeous, finger-spinnable 3D Three.js Christmas tree** and adding a **polyphonic Christmas Music Box** playing classic carols elevates the December experience into a true *"wowwww"* centerpiece worthy of an iPhone 16 Pro OLED screen.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Render a breathtaking, interactive **3D Christmas Tree** inside `AdventModal` using `three` (lazily imported ONLY when `AdventModal` opens, adding 0 kB to initial bundle):
  - Sculpted multi-tiered deep-emerald pine boughs dusted with frosty snow highlights.
  - A spiraling champagne-gold tinsel ribbon & twinkling 3D warm fairy lights (additive glow sprites for real OLED bloom feel).
  - A radiant **3D Star of Bethlehem** topper (with pulsing volumetric glow & golden starlight halo when Day 25 is opened).
  - Gently drifting 3D snow particles & golden dust swirling around the tree.
  - All **25 Advent ornament slots** arranged in a balanced 3D spiral around the branches:
    - Opened days hang glossy ruby / champagne-gold / emerald / pearl / rose-Gaudete 3D ornaments (with warm golden aura rings for ≥80% routine days).
    - Unlocked-but-unopened days pulse as warm golden light beacons.
    - Locked future days appear as subtle frosted starlight pinpoints.
  - **Direct 3D interaction:** smooth 1-finger horizontal drag to spin 360° with velocity inertia + gentle idle auto-rotation, and **tap raycasting** on any unlocked/opened 3D ornament to open that day's Bible verse & wax-sealed letter!
- Build a **Polyphonic Christmas Music Box** (`lib/music-box.ts`) extending our pure Web Audio celesta timbre (zero MP3s, 100% offline) with 5 curated public-domain carols:
  1. *Silent Night* (*Đêm Thánh Vô Cùng*)
  2. *O Holy Night* (*Đêm Thánh*)
  3. *Joy to the World* (*Phước Cho Nhân Loại*)
  4. *We Wish You a Merry Christmas*
  5. *Jingle Bells*
- **Music Box Scope & Settings:**
  - **Default (`"advent"`):** Music box controls live inside `AdventModal` and automatically pause gently when closing the Advent modal.
  - **Configurable in Settings (`"everywhere"`):** Inside the Holiday card in Settings (`NiksApp.tsx`), Kaylie can toggle Music Box scope between **"Chỉ trong Mùa Vọng" / "Advent only"** (default) and **"Khắp ứng dụng" / "Everywhere"**. When `"everywhere"` is enabled, a compact `🎵` music-box button appears in the Today header (playing/pausing or cycling carols) and music continues smoothly across tabs and Guided Ritual Mode!
  - Stored in `localStorage` under `"niks-music-scope"` (`"advent" | "everywhere"`, device-local like sound mute).

### Non-Goals
- No Prisma/DB schema changes or new API routes.
- No external `.mp3`/`.wav`/`.glb`/texture network downloads (100% procedural Three.js geometry + canvas glow sprite textures + Web Audio synthesis so offline PWA works flawlessly).
- No autoplay on page load (respects iOS Safari user-gesture policy).

### Anti-Goals
- **No GPU battery drain when hidden:** Dispose/pause the Three.js `requestAnimationFrame` loop whenever `AdventModal` closes, when the keepsake reveal overlay is open? (keep subtle pause when `document.visibilityState === "hidden"` or modal closed, and dispose all geometries/materials/textures/renderer cleanly on unmount so zero WebGL context leaks occur!).
- **No scroll hijacking on touch:** Horizontal drag spins the tree (`touch-action: pan-y` on canvas so vertical page scroll inside `AdventModal` stays effortless on iPhone!).
- **No jarring audio cuts:** Smooth gain fade-in/out when starting, pausing, switching songs, or backgrounding the app.

---

## 3. Constraints

- **Dependencies:** Adds `three` and `@types/three` (only dependency added), loaded exclusively via dynamic `import("three")` inside `components/AdventTree3D.tsx`.
- **Offline PWA:** Bump `public/sw.js` cache from `niks-v7` to `niks-v8`.
- **Bilingual VI/EN:** Song titles, music-box controls, 3D hint (`"Vuốt để xoay cây 360° · Chạm quả châu để mở"` / `"Drag to spin 360° · Tap ornaments to open"`), and Settings scope labels all bilingual via `useI18n()`.
- **Accessibility & Motion:**
  - Under `prefers-reduced-motion: reduce` or if WebGL context creation fails, render the existing crisp 2D `AdventTreeSvg` seamlessly with zero errors.
  - Provide an accessible `"2D / 3D"` toggle pill or rely on the 25-door grid right below so keyboard/screen-reader users always have full access to all 25 days.

---

## 4. Detailed Design

### 4.1 Polyphonic Christmas Music Box (`lib/music-box.ts`)

Pure Web Audio music-box engine reusing/sharing the lazy iOS-safe `AudioContext` from `lib/chimes.ts` (exporting `getSharedAudioContext()` & `playCelestaTone()` from `lib/chimes.ts` so there is only ONE `AudioContext` across the entire app!).

#### Public-Domain Carols (`CAROLS`)
Each carol defines:
```ts
export type CarolNote = {
  /** Midi note number(s) played together (melody + optional gentle bass/harmony) */
  midi: number[];
  /** Duration in beats */
  beats: number;
};

export type Carol = {
  id: string;
  titleVi: string;
  titleEn: string;
  bpm: number;
  notes: CarolNote[];
};
```
Five authentic, gentle celesta arrangements (16–32 bars each, looping seamlessly or advancing to the next carol with a 1.5s breath between tracks!):
1. `silent-night` — *Đêm Thánh Vô Cùng* / *Silent Night* (3/4, 78 BPM, lush melody + soft C/G/F bass warmth)
2. `o-holy-night` — *Đêm Thánh* / *O Holy Night* (6/8, 66 BPM, soaring reverent verse & chorus)
3. `joy-to-the-world` — *Phước Cho Nhân Loại* / *Joy to the World* (4/4, 96 BPM, sparkling descending scale)
4. `we-wish-you` — *Chúc Mừng Giáng Sinh* / *We Wish You a Merry Christmas* (3/4, 108 BPM)
5. `jingle-bells` — *Jingle Bells* / *Jingle Bells* (4/4, 114 BPM, crisp high music-box sparkle)

#### Playback Controller (`musicBox` singleton + React hook `useMusicBox`)
- Lookahead Web Audio scheduler (schedules notes 150ms ahead using `ctx.currentTime` so timing is rock-solid even while spinning 3D WebGL at 60–120fps!).
- Soft master gain node (`0.14` comfortable background volume with `0.25s` fade-in and `0.2s` fade-out on pause/stop).
- Automatically pauses on `document.visibilitychange` (`hidden`) and when global sound is muted (`setSoundEnabled(false)`).
- Exports:
  - `MUSIC_SCOPE_KEY = "niks-music-scope"`
  - `export type MusicScope = "advent" | "everywhere"`
  - `getMusicScope(): MusicScope`, `setMusicScope(scope: MusicScope): void`
  - `midiToHz(midi: number): number`
  - `CAROLS: readonly Carol[]`
  - Controller methods: `start(carolIdx?)`, `pause()`, `toggle()`, `nextCarol()`, `prevCarol()`, `selectCarol(idx)`, `subscribe(listener)` + `getSnapshot()`.

### 4.2 Interactive 3D Christmas Tree (`components/AdventTree3D.tsx`)

Dynamically imports `three` inside `useEffect`, rendering into a responsive `<canvas>` container (`height: 310px`, rounded midnight-sky glass frame) inside `AdventModal`:

#### Visual Craft (Designed for OLED Wow!)
1. **Rich Layered Pine Tree:**
   - Warm sculpted wooden trunk + snowy circular base mound dusted with sparkling frost.
   - **6 overlapping organic pine tiers** (deep velvet forest pine `#0F3B2E` → `#1E5B47` → `#2F7A61` with scalloped/perturbed lower bough rims and soft frosted white-gold snow-tipped edges using vertex colors & `MeshStandardMaterial` with subtle roughness/metalness).
2. **Spiraling Golden Garland & Twinkling Fairy Lights:**
   - Smooth 3D helical `TubeGeometry` champagne-gold ribbon (`#F2C97D`, subtle emissive shimmer) wrapping from base to peak.
   - **60 tiny glowing fairy-light sprites** spiraling along the boughs (alternating warm amber `#FFE699`, soft cream `#FFFBF4`, and ruby `#FF6B7D`) using a crisp procedural radial-glow `<canvas>` texture with `AdditiveBlending`, gently breathing at staggered phases.
3. **Radiant 3D Star of Bethlehem Topper:**
   - Extruded 8-point/5-point sculpted golden crystal star crowning the peak (`y` top).
   - Dim subtle warm silhouette before Day 25; when Day 25 is opened, blazes bright gold with a rotating dual-layer additive light halo and soft starlight rays!
4. **25 Interactive 3D Advent Ornaments:**
   - Positioned in an evenly spaced golden-angle 3D spiral around the pine tiers (`advent3DPositions()` pure helper in `lib/advent-3d.ts` so coordinates are unit-tested for spacing & bounds, with Day 25 at the treetop star!).
   - Each **opened** day renders a gleaming glossy 3D ornament sphere/octahedron/star (`MeshPhysicalMaterial` / `MeshStandardMaterial` with clear sheen & emissive glow, colored by Advent week — amethyst-violet Hope/Peace, Gaudete rose Joy, ruby Love, gold Christmas — with a golden cap!).
   - Days in `glowDays` (≥80% routine completed) gain an extra glowing champagne-gold halo sprite behind the ornament!
   - **Unlocked unopened** days pulse as glowing warm golden beacons inviting a tap.
   - **Locked** days show tiny frosted starlight pinpoints.
5. **Atmospheric 3D Snowfall & Warm Lighting:**
   - 120 drifting 3D snow & golden stardust `Points` swirling softly around the tree.
   - Three-point warm storybook lighting: soft moonlight rim `DirectionalLight`, warm golden hearth `PointLight` from below/front, cool twilight `HemisphereLight`, and subtle peak star `PointLight` when Day 25 is lit!
6. **Touch Spin & Tap Raycasting:**
   - Pointer-down / pointer-move tracks horizontal drag delta (`dx`): if total movement `> 8px`, spins `treeGroup.rotation.y` smoothly with momentum damping (`velocity *= 0.94`) and gentle idle auto-rotation (`+0.0035 rad/frame`).
   - If pointer-up has movement `<= 8px`, raycasts against the 25 ornament hit-spheres (generous invisible hit radius for easy finger tapping) and calls `onSelectDay(day)`!
   - Full WebGL disposal (`geometry.dispose()`, `material.dispose()`, `texture.dispose()`, `renderer.dispose()`) on unmount, plus `webglcontextlost` fallback to 2D `AdventTreeSvg`.

### 4.3 Music Box UI & Settings Integration (`components/Advent.tsx`, `components/NiksApp.tsx`)

1. **Inside `AdventModal` (always shown when Christmas mode is on):**
   - A compact, warm **Music Box Strip** right below the 3D tree stage:
     - Play / Pause button (`▶` / `❚❚` with spinning/glowing music-note icon when playing)
     - Current bilingual carol title (*Đêm Thánh Vô Cùng* / *Silent Night*)
     - Next carol button (`⏭`) to cycle through all 5 songs anytime!
   - When `AdventModal` closes: if `musicScope === "advent"` (the default), smoothly fades out and pauses the music box; if `musicScope === "everywhere"`, lets it keep playing seamlessly across Niks!
2. **Inside Settings (`NiksApp.tsx` Holiday card):**
   - Right below the `Auto / Christmas / Off` theme segmented control (when `xmas` is enabled), adds a clean segmented control:
     - Label: *"Hộp nhạc Giáng Sinh" / "Christmas music box"*
     - Options: **"Trong Mùa Vọng" / "Advent only"** (default) · **"Khắp ứng dụng" / "Everywhere"**
     - Helper note: *"Nghe giai điệu hộp nhạc Giáng Sinh khi mở Lịch Mùa Vọng hoặc xuyên suốt ứng dụng."*
3. **Today Header (`NiksApp.tsx`, ONLY when `xmas && musicScope === "everywhere"`):**
   - Renders a compact `.iconbtn.xmas-musicbtn` (`🎵`, softly pulsing when playing) beside the Snowglobe `❄️` button:
     - Tap to Play / Pause the background carols (long-press or tiny next action, or tapping while playing pauses and shows carol toast; even cleaner: tap toggles play/pause and shows `"🎵 Đang phát: Đêm Thánh Vô Cùng"` toast!).

---

## 5. Files to Create & Modify

### New Files
- `lib/advent-3d.ts` — Pure 3D spiral layout helper (`advent3DPositions()`, ornament color palette by Advent week) so 3D positions are deterministic and unit-tested without needing WebGL.
- `lib/music-box.ts` — 5 polyphonic public-domain Christmas carols, lookahead Web Audio celesta music-box controller, `MusicScope` (`"advent" | "everywhere"`), and `useMusicBox` hook.
- `components/AdventTree3D.tsx` — Lazy-loaded Three.js 3D Christmas Tree canvas with 360° touch spin inertia, ornament raycasting, glowing fairy lights, 3D snow, Day 25 Bethlehem Star rays, WebGL cleanup, and automatic 2D `AdventTreeSvg` fallback.
- `tests/music-3d.test.ts` — Unit tests for `lib/advent-3d.ts` (25 unique 3D positions, safe cone radius & spacing, Day 25 topper), `lib/music-box.ts` (5 carols integrity, `midiToHz`, scope defaults, SSR-safe no-op playback), and SW `niks-v8`.

### Modified Files
- `package.json` & `package-lock.json` — Add `three` and `@types/three`.
- `lib/chimes.ts` — Export `getSharedAudioContext()` and `playCelestaTone()` so `lib/music-box.ts` shares the exact same iOS-unlocked `AudioContext` and mute preference.
- `components/Advent.tsx` — Mount `<AdventTree3D />` inside `AdventModal` (with 2D fallback + subtle `2D/3D` switch) and add the Music Box Strip below the tree; auto-pause music box on close when `musicScope === "advent"`.
- `components/NiksApp.tsx` — Add Music Box scope setting (`Advent only` / `Everywhere`) in Settings Holiday card, and show compact `🎵` header button on Today when `xmas && musicScope === "everywhere"`.
- `app/christmas.css` — Styles for `.advent-3d-wrap`, `.advent-3d-hint`, `.music-strip`, `.xmas-musicbtn` (playing pulse), and `prefers-reduced-motion: reduce` safety.
- `public/sw.js` — Bump `CACHE` from `niks-v7` to `niks-v8`.
