# Niks — Christmas Theme UI Revamp Design ("Cozy Storybook Christmas")

**Date:** 2026-11-28  
**Figma Reference:** [Niks — Christmas Theme Concepts (Direction A+)](https://www.figma.com/design/fqXGExam0RfM0tBryrUrZW?node-id=9-62)  
**Status:** Draft (pending user approval)

---

## 1. Intent & Why

Give **Niks** a seasonal Christmas UI revamp that delivers a genuine **"wow" moment** when Kaylie opens her iPhone skincare app during the holidays — elevating it well beyond a flat red/green color swap while staying faithful to Niks's cozy, hand-illustrated pastel personality.

The revamp layers storybook warmth (pine garland, glowing fairy lights, snow-dusted velvet crimson hero, hanging ornament progress, snowy village routine trail, and a 28-day Christmas tree forest) together with subtle living motion (breathing light halos, 2-depth snowfall, swaying bauble, flickering cottage windows, and festive celebration bursts).

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Unmistakable Storybook Christmas "wow"** across the primary flows (**Today**, **Routine Journey**, **Progress**) and cohesive palette/atmosphere across **Shelf**, **Mood**, and **Settings**.
- **Living light & snow effects** that feel warm, delicate, and tactile — especially during evening skincare routines (`pm` sky).
- **Non-destructive seasonal toggle** in Settings (`Auto` / `Christmas` / `Off`) so default Niks remains 100% intact when turned off or outside the holiday season.
- **Day & Evening adaptation** matching Niks's existing `useSky()` time-of-day system: warm Eggnog Cream during the day, deepening into a snowy evergreen twilight after 5 PM where fairy lights, tree ornaments, and cottage windows glow brighter.
- **Full VI / EN bilingual support** for all new holiday labels, Settings options, and mascot messages.

### Non-Goals
- No database schema changes or new API routes (theme preference lives in `localStorage` per device, matching `niks-lang` and `niks-sky`).
- No new npm dependencies or heavy raster backgrounds (all illustrations, trees, village, garland, and snowflakes are lightweight inline SVG + CSS).
- No changes to core routine, product, PAO, clash, skin log, mood, or progress calculation logic.
- No changes to PWA app icons on the iPhone home screen (iOS caches home-screen icons statically).

### Anti-Goals (What Would Make This Fail)
- **Cluttered or unreadable text:** Snowflakes, garland, or glow effects must never obstruct headers, step names, or interactive tap targets.
- **Garish / harsh animations:** No fast disco blinking, heavy neon colors, or jarring motion; all animations must pause cleanly under `prefers-reduced-motion: reduce`.
- **iPhone Safari jank or battery drain:** No heavy continuous JS particle loops or unthrottled blur animations; animations must stick to GPU-composited `transform` and `opacity`.
- **Broken status bar / safe-area blending:** The iPhone notch / Dynamic Island safe-area top bar (`body::before` and `<meta name="theme-color">`) must match the dark evergreen pine garland canopy cleanly.

---

## 3. Constraints

- **Architecture:** Next.js 15 App Router client shell (`components/NiksApp.tsx`), plain CSS (`app/globals.css`), inline SVGs (`components/art.tsx`, `components/Mascot.tsx`, `components/RoutineView.tsx`, `components/Growth.tsx`).
- **Offline / PWA:** Works completely offline without external image requests; bump service worker cache version in `public/sw.js` (`niks-v4` → `niks-v5`) if needed so returning users pick up the new assets cleanly.
- **Safe areas:** Respect `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)` across the pine-garland canopy and floating liquid-glass tab bar.

---

## 4. Approaches Considered

| Approach | Summary | Trade-offs |
|---|---|---|
| **1. Dedicated Theme Layer + Bespoke SVG Scenes + GPU CSS Snow & Glow *(Selected)*** | `lib/theme.tsx` (`ThemeProvider`, `data-theme="xmas"`), `components/Christmas.tsx` for bespoke festive SVGs, dedicated `app/christmas.css` for tokens, day/twilight overrides, and GPU CSS snow/glow animations. | Full Direction A+ "wow" fidelity, zero new deps, zero DB changes, silky-smooth & battery-friendly on iPhone Safari, cleanly extensible to future seasonal themes (e.g., Tết). |
| **2. Same Theme Layer + HTML5 `<canvas>` Physics Snow** | Same bespoke SVGs as Approach 1, plus a full-screen `requestAnimationFrame` `<canvas>` snowfall & tap-coordinate particle engine. | Slightly more organic wind/tap physics, but adds JS render-loop complexity and higher mobile battery cost than pure CSS flakes. |
| **3. Lightweight CSS Reskin + Snow Overlay Only** | Restyle existing CSS variables + snow overlay + simple hat on cat, without bespoke Hero bauble/tree, Snowy Village, or Tree Forest SVGs. | Smallest diff, but misses the Storybook "wow" factor the user specifically asked for. |

**Picked:** **Approach 1** — chosen by the user for full visual magic with clean isolation and rock-solid iOS performance.

---

## 5. Detailed Design

### 5.1 Theme State, Activation & Settings (`lib/theme.tsx`, `components/NiksApp.tsx`)
- **Provider:** `ThemeProvider` wraps `<App />` alongside `LangProvider` in `components/NiksApp.tsx`.
- **Preference:** `ThemePref = "auto" | "xmas" | "off"`, stored in `localStorage` under `"niks-theme"`, defaulting to `"auto"`.
- **Auto window:** Active when local date is between **Nov 25 and Jan 5** (inclusive: `(month === 10 && day >= 25) || month === 11 || (month === 0 && day <= 5)`). This ensures it activates immediately in late November through New Year's.
- **URL override:** `?xmas=1` forces Christmas mode on and `?xmas=0` forces it off for easy preview/testing (without mutating `localStorage`), mirroring `?sky=pm`.
- **DOM & iOS Status Bar Sync:**
  - Sets `document.body.dataset.theme = xmas ? "xmas" : ""`.
  - Coordinates `<meta name="theme-color">` and `body::before` safe-area fill with `useSky()`:
    - When `xmas` is active: `#1F4A3C` (`am`/`day`) or `#122B23` (`pm` twilight) so the iPhone status bar blends seamlessly into the top evergreen pine garland canopy.
    - When `xmas` is off: unchanged (`#FCE1D4` / `#FFF7E6` / `#1E2A3A`).
- **Settings Panel:** Add a `"Giao diện lễ hội"` / `"Holiday theme"` card with a 3-segment control (`Tự động` / `Auto`, `Giáng sinh` / `Christmas`, `Tắt` / `Off`) and helper text noting the Nov 25 – Jan 5 auto window.

### 5.2 Visual Tokens & Day / Twilight Lighting (`app/christmas.css`)
Imported from `app/layout.tsx` right after `./globals.css`. All rules scoped under `body[data-theme="xmas"]`:

- **Daytime (`am` / `day`) — Direction A+:**
  - Canvas backdrop: Warm Eggnog Cream gradient (`#F6DFC3` → `#FDF4E4` → `#F7E8D2`)
  - Card surface: `#FFFBF4`, soft surface `#F5E7D2`, subtle gold-cream border (`rgba(229, 181, 92, 0.45)` / `#EAD8BF`)
  - Primary accent: Velvet Cranberry (`#B82D40` → `#751927`)
  - Secondary accent: Evergreen Pine (`#2A5F4E` → `#1F4A3C`)
  - Gold highlight: Mulled Gold (`#E5B55C` / `#FFE699`)
  - Ink: Cocoa `#2C2224`, Muted `#786669`
- **Evening Twilight (`pm`, after 5 PM or `?sky=pm`):**
  - Deep snowy pine twilight sky (`#0E201B` → `#1B382F` → `#294F44`) with glowing golden crescent moon, twinkling stars, and soft snow reflection along the bottom lagoon.
  - Page-level text/subtitles/controls outside cards switch to warm snow cream (`#FFFBF4` / `rgba(255, 251, 244, 0.78)`), while cards remain warm `#FFFBF4` with deeper shadows and faint gold rim highlights (matching Niks's proven high-contrast `pm` readability pattern).
  - Fairy-light bulb halos, Hero tree glow, and cottage windows increase glow intensity in `pm` for dramatic cozy contrast during evening skincare.
- **Liquid-Glass Festive Tab Bar:** Warm cream glass (`rgba(255, 251, 244, 0.9)`), gold hairline border (`rgba(229, 181, 92, 0.55)`), soft cranberry-blush active pill blob with gold rim, active tab tint `#A8283B`.

### 5.3 Global Living Atmosphere (`components/Christmas.tsx`)
1. **`GarlandCanopy`:** Fixed across the top of the app frame (`max-width: 480px`, `z-index: 25`, `pointer-events: none`), sitting directly below `env(safe-area-inset-top)`. Renders layered evergreen pine boughs, holly berries, and 6–8 hanging warm amber (`#FFE699`) & ruby (`#F05A6B`) fairy-light bulbs. Each bulb has a soft radial halo with staggered breathing twinkle keyframes (`opacity` + `transform: scale`). When `xmas` is active, `.views` gets extra top padding (~44px) so page headers (`Hi Kaylie`, `Lịch trình`, etc.) sit cleanly beneath the garland without overlap.
2. **`Snowfall`:** Fixed full-viewport `pointer-events: none` layer (`z-index: 15`) containing ~26 lightweight CSS-animated flakes split into two depth tiers:
   - Far tier: larger soft blurred translucent circles drifting slowly.
   - Near tier: crisp tiny white snowflakes + a few subtle golden 4-point sparkles drifting diagonally with gentle horizontal sway.
   - Completely paused/hidden under `@media (prefers-reduced-motion: reduce)`.

### 5.4 Screen-by-Screen Components

#### Today (`components/NiksApp.tsx`, `components/Mascot.tsx`, `components/Smart.tsx`)
- **Header:** Festive holiday app icon badge (sleeping cat on golden moon in a Santa hat inside a gold-rimmed pine square) and subtle holiday date flourish.
- **Dressed-up Niks Cat (`components/Mascot.tsx`):**
  - When `xmas` is active, `Cat` renders a plush crimson Santa hat with cream trim & holly sprig, pine-and-gold knit scarf, and golden bell collar — cleanly compatible with all 5 moods (`happy`, `sleepy`, `cheer`, `idle`, `nudge`).
  - `mascotSays` includes seasonal bilingual VI/EN holiday lines when `festive: true` (while preserving milestone, sleepy late-night, routine-done, and streak encouragement logic).
  - **Boop Sparkle Burst:** Tapping the mascot triggers a brief CSS burst of snowflakes & gold stars radiating around the cat (keyed by existing `wiggle` state).
  - Speech bubble gets a delicate gold hairline border (`rgba(229, 181, 92, 0.65)`).
- **Storybook Hearth Hero Card:**
  - Deep velvet crimson gradient (`#B22C3E` → `#751927`), double gold-foil inner border, soft snowbank frosting resting on the top-left corner.
  - **Hanging Golden Bauble Progress Ornament** (`HeroBaubleRing`): Replaces the standard `Ring` with a hanging ornament (string + gold cap + circular progress track + percentage/done display) that gently sways (`@keyframes baubleSway`).
  - Illustrated **miniature lit Christmas tree + wrapped presents** on the right with softly twinkling ornaments and topper star.
  - **Gold-shimmer CTA pill** (`#F8DC98` → `#E5B55C`, deep wine text `#4A121B`) with an occasional soft diagonal sheen sweep.
- **Tonight Card (`Tối nay dùng gì?`):** Deep forest pine gradient (`#1C3E33` → `#112821`), subtle gold border, snowy sparkle accent.
- **Wrapped Gift-Tag Mini Tiles:** Streak and Expiring/Wishlist tiles get a satin ribbon top bar and corner bow SVG (`GiftRibbon`).

#### Routine (`components/RoutineView.tsx`)
- **Snowy Christmas Village Journey (`ChristmasVillageArt`):** Replaces `SceneArt` when `xmas` is active (~210px height, gold hairline border):
  - Snow-capped distant peak, snowy hills, cozy cottage with warm flickering windows and rising animated chimney smoke puffs, grand central lit Christmas tree with twinkling ornaments & glowing star topper, snow-dusted pines, moon, and gentle snowfall inside the scene.
- **Candy-Cane Progress Trail:** Red-and-white striped completed rail, golden milestone dots, Santa-hat cat avatar marker, and a **wrapped gift box** at the finish node (gently wiggles when 1 step remains; opens/sparkles when all steps are done).
- **Step Cards:** Festive numbered badges (crimson/pine with gold digits) and deep evergreen + gold checkmark buttons when ticked.
- **Walkthrough Mode:** Soft frosty winter backdrop tint and subtle snow/gold accents on `.rstage`.
- **Routine Complete Celebration (`party`):** When `xmas` is active, swaps default confetti for falling **snowflakes, golden 4-point stars, and crimson/pine ribbons** alongside the cheering Santa-hat Niks cat.

#### Progress (`components/ProgressView.tsx`, `components/Growth.tsx`)
- **Snowy Alpine Chalet Backdrop:** Replaces `/bg/picnic.jpg` with a CSS/SVG snowy mountain twilight & pine canopy backdrop (no extra raster image needed; stays crisp and works offline).
- **Habit Score Card:** Frosted gold-trimmed card, cranberry score number, holiday cat avatar badge, and cranberry-to-gold trend line.
- **28-Day Christmas Tree Forest (`Growth.tsx`):** In Christmas mode, `SkinGarden` switches to `"Rừng thông Giáng sinh"` / `"Christmas tree forest"` and renders miniature trees for each day:
  - `none` / `future`: snow patch
  - `seed` (today unlogged): snowy patch with dashed cranberry/gold circle
  - `sprout` (mood only): snow-tipped sapling
  - `bud` (skin logged, not all good): evergreen pine with red & gold ornaments
  - `bloom` (happy skin): tall lit Christmas tree topped with a twinkling gold star!

#### Shelf (`components/ShelfView.tsx`) & Mood (`components/MoodView.tsx`)
- Automatically adopt the pine-garland canopy, snowfall, day/twilight sky, Eggnog/Cranberry/Pine/Gold palette, gold-trimmed cards/sheets, and festive tab bar via `app/christmas.css` so every tab feels cohesive.

### 5.5 Visual QA & Overlap Guardrails (From Close-Up A+ Review)
The following specific layout and contrast fixes from reviewing the A+ mockups must be enforced during implementation:
1. **Status bar vs. pine garland:** Keep all holly berries and fairy-light bulbs strictly along the *lower* edge of the pine canopy (below `env(safe-area-inset-top)`), never behind the iOS clock/signal/battery icons. Give `.views` extra top padding so headers sit cleanly below the hanging bulbs.
2. **Hero Card bauble vs. Christmas tree:** Stagger the hanging golden bauble ornament (top-right) and the miniature lit Christmas tree (shifted left-down from the bauble) so there is zero contact between the bauble rim and the tree's gold topper star.
3. **Hero Card inner gold border:** Keep the tree trunk and wrapped gift boxes comfortably *inside* the gold-foil inner frame (never touching or crossing the border line), and keep the top-left snow cap cleanly above the cycle chip.
4. **Spacing above floating tab bar:** Maintain generous bottom scroll padding so the bottom cards (e.g., Gift-Tag mini tiles) never crowd or collide with the floating liquid-glass tab bar.
5. **Snowy Village skyline:** Position distant mountain peaks to the far left/right so the glowing cottage roof and rising chimney smoke silhouette cleanly against open twilight sky with no overlapping snow triangles.
6. **Routine step number badges:** Ensure product thumbnail containers don't clip the circular step badges (`1`, `2`, `3`), and give each badge a crisp cream halo border.
7. **Progress canopy consistency:** Render the exact same lush pine-garland + breathing fairy-light canopy on Progress as on all other tabs.
8. **28-Day Christmas Tree Forest contrast:** Tint snow-tipped saplings with cool ice-blue (`#E4F1F5` with subtle `#8FB0B8` stroke) against a softly tinted frosted-mint forest card with snow-shelf rows, so snow tips never vanish into a white background.
9. **Holiday Cat Avatar framing:** Center the cat head and Santa hat cleanly inside circular avatar frames (such as the Habit Score card) with inner margin so the pom-pom never clips the gold ring.

---

## 6. What's Left to the Builder

- Exact CSS keyframe timings, easing curves, and individual snowflake positions/delays/sizes.
- Exact SVG path coordinates and micro-spacing adjustments to ensure zero overlap across iPhone SE (375px), iPhone 15/16 (390px), and Pro Max (430px) widths.
- Choosing whether the festive header app icon on Today is an inline SVG replacing `<img className="logo" />` in Christmas mode (recommended so it works offline without adding a new PNG asset).
- Updating `public/sw.js` cache name (`niks-v4` → `niks-v5`) so returning PWA users seamlessly pull the new stylesheet and bundle.
