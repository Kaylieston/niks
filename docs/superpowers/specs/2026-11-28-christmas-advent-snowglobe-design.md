# Niks — Christian Advent Calendar & Interactive Snowglobe Design

**Date:** 2026-11-28
**Branch:** `feat/christmas-theme` (builds directly onto [PR #8](https://github.com/Kaylieston/niks/pull/8))
**Audience:** Kaylie — loves Christmas and is a Christian; goal is a genuinely moving, magical *"wowwww"* experience unfolding across December 1–25.

---

## 1. Intent & Why

Niks already has a Cozy Storybook Christmas visual theme (Dec 1 – Jan 5, plus a secret 5-tap logo unlock before Dec 1). Today is November 28 — three days before December 1.

This feature layers two deeply personal, tactile Christmas experiences directly onto the existing Christmas mode:
1. **A 25-Day Christian Advent Storybook (Dec 1 – Dec 25):** Honors the true meaning of Advent — **Hope, Peace, Joy, and Love**, culminating in the **Star of Bethlehem on Christmas Day** — with bilingual (VI/EN) Bible verses, 25 collectible inline SVG ornaments that hang on an interactive glowing Christmas tree, and wax-sealed **personal letters to Kaylie** on Christmas Eve and Christmas Day (using editable placeholders in a dedicated file).
2. **Interactive Snowglobe & Music-Box Lights:** Turns the existing Christmas canopy, snowfall, and village from passive decoration into living, tactile objects — tapping fairy lights plays *Silent Night* on a synthesized music box, shaking the iPhone (or tapping the snowglobe button) swirls a golden snow flurry, and tapping the cozy village cabin puffs warm chimney smoke.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Make every morning/evening open of Niks in December feel like unwrapping a warm, meaningful Christmas gift.
- Keep **Today** clean and overlap-free by surfacing Advent via one compact card that opens a dedicated full-screen storybook modal.
- Let Kaylie's real skincare consistency shine inside Advent (days with ≥80% routine done give that day's ornament a golden halo) without ever gating Bible verses behind chores.
- Provide an isolated, clearly commented `lib/advent-letters.ts` file so the author can write his exact Christmas Eve & Christmas Day letters right before merging.
- Support a pre-December preview query (`/?xmas=1&advent=25` or `advent=1..25`) so every day, ornament, and letter can be tested on Nov 28.

### Non-Goals
- No Prisma schema migrations (reuses the existing generic key-value `Setting` table and `PUT /api/settings` endpoint).
- No new npm dependencies, external audio files, or remote image assets.
- No Guided Ritual Mode in this slice (tracked as a separate follow-up project).
- No changes to stock (non-Christmas) Niks UI.

### Anti-Goals
- **No guilt or FOMO:** Never lock a missed day's Bible verse permanently or punish a skipped skincare day.
- **No noisy autoplay:** Music-box chimes ONLY sound on intentional tap, never on page load, and can be muted.
- **No layout regressions:** Do not crowd the Today Hero card, do not block top-bar buttons or scrolling with the interactive garland, and respect `prefers-reduced-motion: reduce`.

---

## 3. Constraints

- **Zero new dependencies:** Pure React 19, TypeScript, CSS, inline SVGs, and Web Audio API.
- **Zero schema migrations:** Opened Advent doors persist in the existing Postgres `Setting` table (`key = "adventOpened"`, JSON `{ [year]: number[] }`) via `PUT /api/settings`, with optimistic UI + `localStorage` offline fallback merged on load. Only the device-level music-box mute preference (`"niks-xmas-sound"`) stays strictly in `localStorage`. Routine-completion sparkle derives from existing `state.checks` via `dayStat` (`lib/habits.ts`).
- **Offline-first PWA:** All 25 ornaments, tree artwork, envelopes, and music-box tones work 100% offline. Bump `public/sw.js` cache from `niks-v5` to `niks-v6`.
- **Theme-scoped:** Every new component, listener, and CSS rule activates strictly when `xmas === true` (`body[data-theme="xmas"]`).
- **Bilingual VI/EN:** Every verse, blessing, week theme, candle label, letter placeholder, and UI label supports both Vietnamese and English via `useI18n()`.
- **Accessibility & Motion:** Reduced-motion disables swirling blizzard bursts, bulb sway, and card flip motion in favor of clean fades; keyboard Escape and close button dismiss modals; proper `aria-label` / `aria-pressed` on interactive bulbs, doors, and ornaments.

---

## 4. Approaches Considered

| Approach | Summary | Tradeoff |
|---|---|---|
| **A (Selected)** | **Today Advent Card + Full-Screen Storybook Modal + Global Interactive Garland & Snowglobe** | Adds one compact card below the Hero on Today; protects the clean Hero layout while giving the 25-ornament tree and personal letters a dramatic, distraction-free stage. |
| **B** | Inline 25-day Advent Tree on the Progress tab with a tiny badge on Today | Keeps Today ultra-short, but Kaylie lands on Today daily — burying Advent on Progress weakens the immediate morning surprise. |
| **C** | Turn the Today Hero card itself into an interactive glass Snowglobe dome | High first-frame spectacle, but risks overlapping Hero routine CTA/progress bauble on smaller iPhones and still needs a modal for all 25 doors. |

**Why Approach A:** Preserves the carefully verified Today Hero geometry, delivers the daily "unwrap today's door" moment immediately on open, and gives the ornament tree + wax-sealed letters room to shine.

---

## 5. Detailed Design

### 5.1 Christian Advent Calendar (`lib/advent.ts`, `lib/advent-letters.ts`, `lib/advent-logic.ts`, `components/Advent.tsx`)

#### Calendar & Week Structure (Dec 1 – Dec 25)
Organized into the four Christian Advent weeks plus Christmas Day:
- **Week 1 (Days 1–6):** *Hy vọng / Hope* — Candle 1 lit (warm violet-amber glow)
- **Week 2 (Days 7–13):** *Bình an / Peace* — Candles 1–2 lit
- **Week 3 (Days 14–19):** *Vui mừng / Joy* — Candles 1–3 lit (Candle 3 styled in traditional rose-pink Gaudete glow)
- **Week 4 (Days 20–24):** *Yêu thương / Love* — Candles 1–4 lit
- **Day 25 (Christmas Day):** *Giáng Sinh · Ngôi Sao Bê-lem / Christmas · Star of Bethlehem* — All 4 candles + center white-gold **Christ Candle** lit!

#### Daily Content (`lib/advent.ts`)
Each of the 25 days defines:
- `day: 1..25`
- `week: 1 | 2 | 3 | 4 | 5` (5 = Christmas Day)
- `ornament`: one of 25 distinct inline SVG ornament keys (e.g., `candle`, `star`, `dove`, `angel`, `wreath`, `lantern`, `bell`, `manger`, `heart`, `crown`, `snowflake`, `pine`, `scroll`, `cocoa`, `olive`, `shepherd`, `music`, `chalet`, `moonstar`, `ribbon`, `gift`, `catstar`, `gingerbread`, `evecandle`, `bethlehem`)
- `refVi` / `refEn`: scripture citation (e.g., *Giăng 1:5* / *John 1:5*, *Ê-sai 9:6* / *Isaiah 9:6*, *Lu-ca 2:10–11* / *Luke 2:10–11*, *Thi Thiên 23:1–3* / *Psalm 23:1–3*, etc.)
- `verseVi` / `verseEn`: short, warm, authentic Bible verse (1–2 sentences)
- `noteVi` / `noteEn`: 1-line cozy encouragement tying faith, rest, and gentle self-care together
- `treePos: { x: number; y: number }`: exact non-overlapping coordinate on the Advent Tree SVG (`viewBox="0 0 320 260"`), with Day 25 sitting at the very top as the **Star of Bethlehem** topper.

#### Personal Letter Placeholders (`lib/advent-letters.ts`)
A small, standalone, clearly commented module holding optional personal letters keyed by Advent day (`24` and `25` by default):
```ts
export type PersonalLetter = {
  day: number;
  sealLabelVi: string;
  sealLabelEn: string;
  titleVi: string;
  titleEn: string;
  bodyVi: string[]; // paragraphs
  bodyEn: string[];
  signOffVi: string;
  signOffEn: string;
};
```
- Pre-populated with warm, natural placeholder messages clearly marked at the top of the file with a comment block (`EDIT BEFORE MERGING: Replace these two letters with your own words for Kaylie`) so the experience works beautifully out-of-the-box and takes <1 minute to personalize.

#### Unlocking, Preview & Persistence (`lib/advent-logic.ts`)
Pure, unit-testable functions:
- `adventCurrentDay(now: Date, previewParam?: string | null): number`
  - If `previewParam` parses to an integer `1..25` (from `?advent=N`), returns `N` immediately (works on any calendar date, e.g., Nov 28!).
  - Else if `now.getMonth() === 11` (December): returns `Math.min(25, now.getDate())`.
  - Else if `now.getMonth() === 0 && now.getDate() <= 5` (Jan 1–5): returns `25` (full keepsake access through end of holiday window).
  - Else (before Dec 1, e.g. secret-toggle unlocked on Nov 28): returns `0` (countdown teaser mode).
- `daysUntilAdvent(now: Date): number`: days remaining until Dec 1 of the current year (used when `adventCurrentDay === 0`).
- `adventCandlesLit(day: number): number`: returns `0` (before Dec 1), `1` (Days 1–6), `2` (Days 7–13), `3` (Days 14–19), `4` (Days 20–24), `5` (Day 25 — includes Christ candle).
- `isDayUnlocked(day: number, currentDay: number): boolean`: `day >= 1 && day <= currentDay`.
- **Opened Doors Persistence:** Persisted in Postgres `Setting` (`key = "adventOpened"`, value JSON `{ [year: string]: number[] }`, e.g. `{"2026":[1,2,3]}`) via `PUT /api/settings` (zero Prisma schema changes), hydrated into `state.settings.adventOpened` in `lib/state.ts`. Year is derived from December's year (so Jan 1–5 2027 reads `"2026"` and her tree stays intact through New Year). Client updates optimistically, mirrors to `localStorage` (`"niks-advent-opened"`) as offline fallback, and merges server + local sets so an opened ornament is never lost.
- **Routine Sparkle:** For any December day `d`, compute `dateStr = "${seasonYear}-12-${pad(d)}"` and check `dayStat(state, dateStr)`. If `planned > 0 && ratio >= GOOD_DAY`, that day's ornament on the tree and door card gets a subtle golden aura (`hasGlow = true`).

#### Today Advent Card (`AdventCard`)
Placed right below `.hero` (and above `TonightCard`) on `TodayView` when `xmas === true`:
- Warm crimson-pine glass card with gold trim.
- **Top row:** Mini 5-candle Advent wreath SVG (showing lit flickering flames for the current week) + Week theme chip (*Tuần 1 · Hy vọng* / *Week 1 · Hope*, or *Đếm ngược Mùa Vọng* / *Advent Countdown* when `currentDay === 0`).
- **Body:**
  - When `currentDay === 0` (pre-Dec 1 preview without `?advent=`): *"Còn X ngày nữa đến ngày 1/12 — 25 ngày lời chúc & cây thông Noel đang chờ bạn"* + subtle hint button to open the tree preview.
  - When `currentDay >= 1` and today's door is **unopened**: pulsing gold envelope badge *"Quà ngày {currentDay} đã mở khoá ✨"* + primary gold pill *"Mở cửa ngày {currentDay}"* (tapping opens the modal directly to today's door!).
  - When today's door is **already opened**: shows today's scripture reference + *"Đã treo {openedCount}/25 món trang trí"* + pill *"Xem cây thông"*.

#### Full-Screen Storybook Advent Modal (`AdventModal`)
A dedicated full-viewport sheet (`className="advent-modal"`, z-index above tabbar/garland, `role="dialog"`, `aria-modal="true"`):
1. **Header bar:** Title (*Mùa Vọng · Advent 2026*), sound mute/unmute toggle for music-box chimes, and close button (`×`).
2. **Interactive Advent Tree Stage:**
   - Rich midnight-pine starry card containing a layered SVG Christmas Tree (`viewBox="0 0 320 260"`) with golden garland drape, 5 Advent candles nestled at the base, and **25 interactive ornament slots**.
   - Unopened slots appear as faint warm starlight dots; opened days render their **bespoke SVG ornament** hanging on the branch; routine-completed days add a soft golden halo behind the ornament; Day 25 illuminates a radiant **Star of Bethlehem** beam from the treetop.
   - Tapping any hung ornament immediately opens that day's Keepsake Card.
3. **25-Door Advent Grid:**
   - 4-column grid for Days 1–24, followed by a full-width golden **Day 25 · Giáng Sinh** card.
   - Three states:
     - **Locked** (`day > currentDay`): frosted deep pine tile with day number and tiny star/lock; tapping gives light haptic + toast (*"Mở vào ngày {day}/12 nhé ✨"*).
     - **Ready** (`day <= currentDay && !opened`): crimson + gold ribbon tile with subtle shimmer; tapping marks opened, plays a warm music-box chord, and opens the Keepsake Card.
     - **Opened**: warm parchment tile showing the day's mini SVG ornament (+ gold dot if routine done that day); tapping re-opens the Keepsake Card.
4. **Daily Keepsake Card & Wax-Sealed Letter (Overlay inside Modal):**
   - Displays Day badge, Week theme (*Hope / Peace / Joy / Love / Christmas*), large SVG ornament, bilingual Bible verse & citation, cozy Niks blessing, and next/prev arrows for browsing opened days.
   - On **Days 24 & 25** (any day present in `ADVENT_LETTERS`): shows a folded cream envelope sealed with a crimson **Wax Seal** (*"Thư riêng gửi Kaylie"*). Tapping the wax seal animates the seal breaking open with a soft music-box arpeggio + gold sparkle particles and reveals the multi-paragraph personal letter with signature.

---

### 5.2 Interactive Snowglobe & Tactile Christmas Magic (`lib/chimes.ts`, `components/Christmas.tsx`, `components/NiksApp.tsx`, `app/christmas.css`)

#### Music-Box Fairy Bulbs (`GarlandCanopy` + `lib/chimes.ts`)
- **`lib/chimes.ts`:** Pure Web Audio API synthesizer (lazy-created single `AudioContext` on first user gesture so iOS Safari unlocks audio cleanly).
  - `playSilentNightNote(stepIndex: number)`: cycles through the 14-note opening melody of ***Silent Night*** (`G4, A4, G4, E4, G4, A4, G4, E4, D5, D5, B4, C5, C5, G4`) using a warm triangle oscillator + soft 2× sine harmonic with 8ms attack and 1.1s exponential decay (celesta / music-box timbre).
  - `playChimeChord()` (for opening an Advent door / breaking the wax seal) and `playSnowShimmer()` (high soft pentatonic sparkle when triggering the snowglobe).
  - Respects mute preference stored in `localStorage` (`"niks-xmas-sound"`, default `"on"` — note: never autoplays, only responds to explicit taps/shakes).
- **`GarlandCanopy` interaction:**
  - `.xmas-garland` keeps `pointer-events: none`.
  - Adds 6 invisible accessible `<button className="xmas-bulb-hit">` elements positioned directly over the 6 hanging bulbs (`pointer-events: auto`, minimum 36×36 tap target confined to the top 50px canopy so `.top` buttons below stay unobstructed).
  - Tapping a bulb triggers a CSS pendulum sway (`bulbSway`), brightens its halo, fires `haptic("light")`, and plays the next *Silent Night* note.

#### Shake-to-Snowglobe (`Snowfall` + `useSnowglobe`)
- **Trigger 1 — Header Snowglobe Button:** On `TodayView` (when `xmas === true`), renders a matching `.iconbtn` snowglobe button (`❄️` inline SVG) right next to the Settings gear.
  - On tap: immediately triggers a **3.5-second Snowglobe Flurry** (`burstNonce`), and if `DeviceMotionEvent.requestPermission` exists (iOS Safari) and hasn't been requested yet, requests motion permission cleanly inside the click handler (silently falling back to tap-only if denied).
- **Trigger 2 — Physical Phone Shake:** Listens to `devicemotion` (`accelerationIncludingGravity` magnitude delta > `18 m/s²`) with a **4-second cooldown** so normal walking doesn't spam it.
- **Visual & Tactile Effect:**
  - `Snowfall` receives `burst: number` (timestamp). While active (3.5s), renders an extra layer of **24 swirling flurry flakes + golden stars** (`xmas-flurry` CSS GPU `transform`/`opacity` keyframes) and temporarily boosts canopy bulb glow.
  - Triggers `haptic("medium")`, `playSnowShimmer()`, and shows a tiny gentle toast on first shake (*"❄️ Quả cầu tuyết đã xoay!" / "❄️ Snowglobe swirled!"*).
  - Under `prefers-reduced-motion: reduce`, replaces the fast flurry with a calm 1.5s soft golden glow pulse.

#### Interactive Snowy Village Cabin (`ChristmasVillageArt`)
- The cabin area in `ChristmasVillageArt` gains an accessible click/tap region (`cursor: pointer`, `role="button"`) that puffs an extra burst of warm chimney smoke (`smokeBurst` class) and brightens the golden cabin windows for 2 seconds with `haptic("light")`.

---

## 6. Files to Create & Modify

### New Files
- `lib/advent-logic.ts` — Pure date, unlock, candle-count, season-year, and preview-param logic.
- `lib/advent.ts` — 25 days of curated Christian Advent bilingual Bible verses, themes, ornaments, and tree coordinates.
- `lib/advent-letters.ts` — Standalone editable personal letters for Dec 24 & Dec 25 (with clear placeholder instructions).
- `lib/chimes.ts` — Pure Web Audio API music-box synthesizer (*Silent Night*, door chord, snow shimmer) + mute helper.
- `components/Advent.tsx` — `AdventCard`, `AdventModal`, `AdventTreeSvg`, `AdventOrnamentSvg` (25 bespoke inline SVGs), `AdventWreathSvg`, and `WaxSealLetter`.
- `tests/advent.test.ts` — Unit tests for `lib/advent-logic.ts`, `lib/advent.ts` data integrity (25 unique days, valid coordinates, bilingual fields, valid letter references), and `lib/chimes.ts` melody/mute logic.

### Modified Files
- `app/api/settings/route.ts` — Allow `"adventOpened"` (JSON stringified object) in `PUT /api/settings` upsert allowlist.
- `lib/state.ts` & `lib/types.ts` — Hydrate `settings.adventOpened: Record<string, number[]>` from Postgres `Setting` table.
- `components/Christmas.tsx` — Tappable music-box bulbs on `GarlandCanopy`, snowglobe flurry burst layer on `Snowfall`, tappable chimney smoke boost on `ChristmasVillageArt`.
- `components/NiksApp.tsx` — Wire `useSnowglobe` hook, snowglobe header button, `AdventCard` on `TodayView`, `AdventModal`, `adventOpened` optimistic + DB persistence, and `burst` prop to `Snowfall` / `GarlandCanopy`.
- `app/christmas.css` — Styles for Advent Card, full-screen Storybook Advent Modal, Advent candles, wax-sealed envelope, interactive bulb sway, snowglobe flurry, and reduced-motion overrides.
- `public/sw.js` — Bump `CACHE` from `niks-v5` to `niks-v6`.

---

## 7. What's Left to the Builder

- Exact SVG path geometry for the 25 mini ornaments (should harmonize with the existing warm pine / crimson / champagne-gold / cream palette in `components/Christmas.tsx`).
- Exact CSS timing curves and responsive spacing for iPhone SE (375px) through Pro Max (430px) inside `AdventModal`.
- Selecting the exact 25 authentic Vietnamese (Bản Truyền Thống / Hiệu Đính warm phrasing) + English (NIV/ESV-style gentle phrasing) verses across the 4 Advent themes.
