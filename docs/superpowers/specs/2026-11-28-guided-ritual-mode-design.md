# Niks — Guided Ritual Mode Design

**Date:** 2026-11-28
**Branch:** `feat/guided-ritual` (branched locally off `feat/christmas-theme`; do not push or open PR)
**Audience:** Kaylie — an evergreen, year-round calm step-by-step companion for morning, evening, hair, and body routines (automatically harmonizing with Christmas mode when active).

---

## 1. Intent & Why

Niks already lets Kaylie tick steps off a checklist (`Journey`) and preview the order (`Walkthrough`, a 2.8-second autoplay). In real skincare, though, active steps have real rhythms — 60 seconds of gentle cleansing, 2 minutes for BHA/AHA or Adapalene to settle before layering, 15 minutes to unwind in a sheet mask.

**Guided Ritual Mode** transforms any routine section (face AM/PM, hair, body) into a serene, unhurried full-screen spa companion:
- One step at a time with a **smart auto-detected wait timer** derived from the product's ingredients, group, and note.
- **Niks the cat does the step alongside Kaylie**, wearing custom inline SVG props (cleanser foam bubbles, toner mist, tiny sheet mask, serum sparkle, SPF sunglasses, cozy PM nightcap) — while keeping its Santa hat & scarf during Christmas mode.
- **Zero rushing:** When a countdown finishes, Niks softly chimes and vibrates, then **waits patiently** until Kaylie taps **"✓ Xong → Bước tiếp" / "✓ Done → Next"**.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Provide 1-tap launch from **Routine (`Journey`)** — showing estimated ritual duration — and a compact sparkle/ritual trigger right beside the CTA on **Today's Hero** (guaranteeing zero overlap with `.moon` or `.xmas-hero-tree` on 375px iPhones).
- Compute sensible default wait durations automatically from existing product metadata (`lib/ingredients.ts` + product group + note) without requiring manual per-step timer configuration.
- Start on the **first unchecked step** of the section (or step 1 if all are already checked, allowing a calm replay) and persist each checked step via the existing `setDone` / `/api/checks` flow.
- Keep the phone screen awake during an active countdown via Screen Wake Lock (`navigator.wakeLock`) when supported, releasing cleanly on pause, finish, close, or tab hide.
- Work year-round in stock Niks (sunrise AM / starry twilight PM palettes) AND seamlessly adapt to Christmas mode (midnight pine & champagne gold) when `xmas === true`.

### Non-Goals
- No Prisma/DB schema changes and no new API routes (uses existing `POST /api/checks`).
- No new npm dependencies or external audio/image assets.
- Do not replace or break existing `Journey` or `Walkthrough` views in `RoutineView.tsx`.
- Do not auto-advance steps when timers finish (explicitly requested: chime/vibrate and wait for tap).

### Anti-Goals
- **No nagging or guilt:** Never force the user to wait out a timer — **"✓ Xong → Bước tiếp"** and **"Bỏ qua hẹn giờ"** work at any moment, even before starting or mid-countdown.
- **No loud surprises:** Reuses `lib/chimes.ts` soft celesta tones (respecting the existing `"niks-xmas-sound"` / sound mute toggle, with a mute toggle right inside the Ritual top bar too).
- **No screen burn or battery drain:** Release Wake Lock whenever paused, completed, closed, or backgrounded (`visibilitychange`), and pause/resync countdown accurately using wall-clock timestamps (`Date.now()`) rather than trusting drifted `setInterval` ticks when the screen locks.

---

## 3. Constraints

- **Zero new dependencies:** Pure React 19, TypeScript, CSS, inline SVGs, Web Audio API (`lib/chimes.ts`), and standard `navigator.wakeLock`.
- **Offline-first PWA:** Everything works offline; bump `public/sw.js` cache to `niks-v7` if modified in this branch.
- **Bilingual VI/EN:** All ritual labels, step cues, timer messages, and `aria-label`s support Vietnamese and English via `useI18n()`.
- **Accessibility & Motion:** Full keyboard support (Escape closes, Space toggles timer when not focused on a button), proper `role="dialog"` + `aria-modal="true"`, body scroll lock + `overscroll-behavior: contain`, safe-area padding (`env(safe-area-inset-top/bottom)`), WCAG AA contrast on both AM/PM and Christmas surfaces, and `prefers-reduced-motion: reduce` disables breathing halo / floating bubbles / sparkles while keeping the crisp progress ring.

---

## 4. Approaches Considered

| Approach | Summary | Tradeoff |
|---|---|---|
| **A (Selected)** | **Dedicated Full-Screen "Cozy Ritual Companion" Overlay (`components/RitualMode.tsx`)** launched from Routine & Today Hero | Adds one focused overlay component while keeping `Journey` & `Walkthrough` untouched, delivering a distraction-free spa-like focus screen with Wake Lock and clean small-screen spacing. |
| **B** | Upgrade `RoutineView`'s existing `"Walkthrough"` (`mode === "steps"`) inline tab | Zero new buttons, but leaves the top nav, scope chips, day strip, and bottom tab bar cluttering the screen during a relaxing routine or 15-min mask. |

**Why Approach A:** Matches the unhurried spa-ritual experience without crowding existing Routine views or risking Today Hero layout regressions.

---

## 5. Detailed Design

### 5.1 Smart Ritual Timer & Step Cue Engine (`lib/ritual.ts`)

Pure, unit-testable logic deriving step duration, guidance cue, and Niks cat prop from a `Product` + optional `Step.note` + section tone (`"am" | "pm"`):

```ts
export type RitualProp =
  | "bubbles"    // Cleanser / Micellar / Exfoliant / Shampoo
  | "mist"       // Toner / Conditioner
  | "active"     // BHA / AHA / Retinoid / Vitamin C / Azelaic / BPO
  | "mask"       // Sheet mask / Face mask / Hair mask
  | "serum"      // Serum / Hair oil / Body oil
  | "cream"      // Daytime moisturiser / Body lotion
  | "nightcap"   // Evening moisturiser / final bedtime seal
  | "sun";       // Sunscreen (SPF)

export type RitualStepPlan = {
  seconds: number;
  prop: RitualProp;
  cueVi: string;
  cueEn: string;
  waitLabelVi: string;
  waitLabelEn: string;
};
```

#### Duration & Prop Priority Rules (`planRitualStep(product, stepNote, tone)`)
Evaluated in clear priority order using `ingredientsOf(product)` (`lib/ingredients.ts`), `product.group`, and name/note keywords:
1. **Sheet / Face Mask** (`group === "Mặt nạ"`): `900s` (15 min), prop `"mask"`, cue *"Thư giãn, để tinh chất thấm sâu 15 phút" / "Unwind and let the essence soak in for 15 min"*.
2. **Hair Mask / Scalp Oil Soak** (`group === "Ủ tóc"` or `/ủ chân tóc|ủ tóc/i` in name): `600s` (10 min), prop `"mask"`, cue *"Ủ dưỡng cho tóc mềm mượt" / "Let the treatment nourish your hair"*.
3. **Warm-water gentle rinse** (`group === "Sữa rửa mặt"` and `/nước ấm/i` in name/note): `30s`, prop `"bubbles"`, cue *"Vỗ nhẹ nước ấm làm dịu da buổi sáng" / "Splash gently with warm water to wake up skin"*.
4. **Cleanser / Shampoo** (`group === "Sữa rửa mặt"` or `group === "Dầu gội"`): `60s`, prop `"bubbles"`, cue *"Massage tròn nhẹ nhàng đủ 60 giây" / "Massage gently in soft circles for 60s"*.
5. **Makeup Remover / Micellar** (`group === "Tẩy trang"`): `45s`, prop `"bubbles"`, cue *"Lau nhẹ nhàng, không chà xát mạnh" / "Sweep gently without tugging"*.
6. **Physical Exfoliant / Scalp Scrub** (`group === "Tẩy da chết"` or `group === "Tẩy da chết da đầu"`): `45s`, prop `"bubbles"`, cue *"Massage thật êm rồi rửa sạch" / "Massage very lightly, then rinse clean"*.
7. **Retinoid** (`ingredients` includes `"retinoid"`): `120s` (2 min), prop `"active"`, cue *"Chấm hạt đậu, đợi da khô ráo trước lớp tiếp theo" / "Pea-sized amount — let skin settle before the next layer"*.
8. **Acids & BPO** (`ingredients` includes `"bha" | "aha" | "azelaic" | "bpo"`): `120s` (2 min), prop `"active"`, cue *"Để hoạt chất thấm đều 2 phút nhé" / "Give the active 2 quiet minutes to absorb"*.
9. **Vitamin C** (`ingredients` includes `"vitc"`): `90s`, prop `"active"`, cue *"Chờ Vitamin C thấm mịn trước bước kế tiếp" / "Let Vitamin C sink in before the next layer"*.
10. **Sunscreen** (`group === "Chống nắng"` or `ingredients` includes `"spf"`): `45s`, prop `"sun"`, cue *"Thoa đủ lượng 2 ngón tay và đợi tiệp vào da" / "Apply two fingers' worth and let it set"*.
11. **Toner / Conditioner** (`group === "Toner"` or `group === "Dầu xả"`): `30s`, prop `"mist"`, cue *"Vỗ nhẹ bằng đầu ngón tay cho da ẩm mịn" / "Pat gently with your fingertips until plump"*.
12. **Moisturiser / Cream** (`group === "Kem dưỡng / Gel"` or `group === "Kem dưỡng"`): `45s`, prop `tone === "pm" ? "nightcap" : "cream"`, cue (PM) *"Khoá ẩm dịu êm để da phục hồi suốt đêm" / "Seal in moisture for overnight repair"* or (AM) *"Dưỡng ẩm nhẹ nhàng trước khi khoá nắng" / "Lock in hydration softly"*.
13. **Serum / Oil / Fallback** (`group === "Serum"`, `"Dầu dưỡng"`, or unknown): `45s`, prop `"serum"`, cue *"Nhỏ vài giọt, áp nhẹ lòng bàn tay cho thấm" / "Press a few drops gently into your skin"*.

Also exports pure helpers:
- `estimateRitualMinutes(steps, byId, tone): number` — rounded total minutes for the Routine launch badge (e.g. `~6 phút`).
- `firstUncheckedIndex(steps, isDone): number` — returns index of first unchecked step, or `0` if all are already checked.
- `formatRitualTime(seconds: number): string` — formats `MM:SS` (`01:00`, `15:00`, `00:05`, clamped `>= 0`).

### 5.2 Niks Cat Ritual Props (`components/Mascot.tsx`)

Extend `<Cat />` with an optional prop `ritualProp?: RitualProp` (default `undefined` so all existing usages remain 100% identical!):
- `"bubbles"`: translucent pearl-white soap bubbles floating around the cat's cheeks & head.
- `"mist"`: soft glowing aqua/cream mist arcs & micro-droplets.
- `"active"`: soft champagne-lavender botanical glow aura & twinkling star beside the cheek.
- `"mask"`: cute white **sheet mask** over Niks's face with soft eye cutouts & happy relaxed eyes (plus a subtle mint/cream sheen).
- `"serum"`: tiny golden serum drop + luminous cheek gleam.
- `"cream"`: soft cream heart-dab on each cheek + cozy warm blush.
- `"nightcap"`: cozy drooping sleepy **nightcap** with pom-pom (when `festive` is `false`; when `festive` is `true`, keeps the festive Santa hat so hats never clash!).
- `"sun"`: adorable tiny **amber-tinted sunglasses** perched over Niks's eyes!

### 5.3 Full-Screen Ritual Companion (`components/RitualMode.tsx`)

Props:
```ts
export function RitualMode({
  open,
  title,
  tone,
  steps,
  byId,
  isDone,
  setDone,
  onClose,
}: {
  open: boolean;
  title: string;
  tone: "am" | "pm";
  steps: Step[];
  byId: Record<string, Product>;
  isDone: (pid: string) => boolean;
  setDone: (pid: string, done: boolean) => void;
  onClose: () => void;
})
```

#### Behavior & State Machine
- **Initial step:** Opens at `firstUncheckedIndex(steps, isDone)`.
- **Per-step timer states:** `"idle"` (ready to start, showing full recommended time — OR auto-ready with 1 tap on `"▶ Bắt đầu hẹn giờ"` / tapping the ring!) → `"running"` → `"paused"` → `"done"`.
  - Wait: starting the timer **paused/ready** vs **auto-running on step entry**? Starting **ready** on Step 1 (so she isn't rushed while picking up the bottle) — AND giving a single prominent tap target right on the countdown ring (`▶ Bắt đầu 01:00`) PLUS allowing **Done → Next** anytime even without running the timer! Let's make sure when she taps `"▶"`, it counts down accurately using an `endsAtRef` wall-clock timestamp (`Math.ceil((endsAt - Date.now()) / 1000)`) so locking the phone during a 15-minute sheet mask never freezes or drifts the timer!
- **Timer completion (`remaining === 0`):**
  - Transitions to `"done"` state (ring turns radiant gold/sage, label reads *"✨ Đủ thời gian rồi! Chạm bên dưới khi bạn sẵn sàng"* / *"✨ Time's up! Tap below when you're ready"*).
  - Fires `haptic("success")` + `playRitualBell()` (a gentle two-note warm celesta chime added to `lib/chimes.ts`, honoring `getSoundEnabled()`).
  - **Does NOT auto-advance or auto-tick** — waits patiently for Kaylie to tap **"✓ Xong → Bước tiếp"** (or **"✓ Hoàn thành nghi thức"** on the last step).
- **Controls:**
  - Top bar: Step progress dots (`1..N`, tappable to jump to any step), section title (`Buổi tối · 2/5`), sound mute toggle (`🔔 / 🔕`), and Close (`✕`).
  - Centerpiece: Breathing SVG progress ring (`size 224px`) wrapping `<Cat mood={catMood} size={118} festive={xmas} ritualProp={plan.prop} />` with live `MM:SS` countdown pill directly beneath the cat.
  - Step copy: Product group badge, Product name, custom `step.n` / `product.note` if present, plus the smart ritual cue (`plan.cueVi/En`).
  - Timer controls row: `−15s` (clamped ≥15s), `▶ Bắt đầu / ❚❚ Tạm dừng`, `+30s` (clamped ≤30 min), and `Đặt lại` when finished/paused.
  - Primary bottom CTA: Full-width pill **"✓ Xong → Bước tiếp theo"** (or **"✨ Hoàn thành nghi thức"** on the last step). Tapping marks the current step done via `setDone(prod.id, true)` (if not already done), resets timer for the next step, and advances — or closes the modal on the final step (where `setDone` already fires `celebrate()` when all steps are done!).
- **Screen Wake Lock:** Acquires `navigator.wakeLock.request("screen")` whenever `timerState === "running"` and `document.visibilityState === "visible"`, re-acquires on `visibilitychange` if still running, and releases on pause, timer done, close, or unmount.
- **Body scroll lock & focus:** Locks `document.body.style.overflow = "hidden"` while open, moves focus to close button on open, restores focus on close, Escape closes.

### 5.4 Entry Points (`components/RoutineView.tsx`, `components/NiksApp.tsx`)

1. **Routine tab (`RoutineView.tsx`):**
   - On `Journey` view when `steps.length > 0`: adds a sleek full-width `"✨ Bắt đầu nghi thức hướng dẫn · ~X phút"` / `"✨ Start guided ritual · ~X min"` button right above the step list (`jlist`).
   - Also accepts an optional `autoRitual?: boolean` flag on `RoutineTarget` (`NiksApp.tsx`) so launching from Today's Hero immediately switches to Routine for that scope/section AND opens `RitualMode` in one tap!
2. **Today tab (`NiksApp.tsx`):**
   - Inside `.hero` when `heroTotal > 0`: wraps the existing primary `"Bắt đầu"` / `"Làm tiếp"` pill and a compact circular `✨` Ritual trigger button (`.hero-ritual-btn`, `42×42`, `aria-label="Bắt đầu nghi thức hướng dẫn" / "Start guided ritual"`) in a `.hero-actions` flex row (`max-width: 64%`), staying completely clear of both `.moon` (stock) and `.xmas-hero-tree` (Christmas)!

---

## 6. Files to Create & Modify

### New Files
- `lib/ritual.ts` — Pure smart step-duration & prop planner (`planRitualStep`, `estimateRitualMinutes`, `firstUncheckedIndex`, `formatRitualTime`).
- `components/RitualMode.tsx` — Full-screen Cozy Ritual Companion modal with wall-clock timer, Wake Lock, breathing SVG ring, cat companion, and relaxed wait-for-tap flow.
- `tests/ritual.test.ts` — Unit tests for every duration/prop rule, time formatting, `firstUncheckedIndex`, `estimateRitualMinutes`, `playRitualBell` SSR safety, and CSS reduced-motion contract.

### Modified Files
- `lib/chimes.ts` — Add `playRitualBell()` (gentle two-note celesta chime when a ritual countdown finishes, respecting `getSoundEnabled()`).
- `components/Mascot.tsx` — Add optional `ritualProp?: RitualProp` inline SVG accessory layer (compatible with `festive={true}`).
- `components/RoutineView.tsx` — Render `"✨ Start guided ritual · ~X min"` launch bar in `Journey` and mount `<RitualMode />`; honor `target?.ritual` auto-open.
- `components/NiksApp.tsx` — Extend `RoutineTarget` with optional `ritual?: boolean` and add the compact `✨` ritual trigger beside Today's Hero CTA inside `.hero-actions`.
- `app/globals.css` & `app/christmas.css` — Styles for `.hero-actions`, `.hero-ritual-btn`, `.ritual-launch`, `.ritual-modal` (AM sunrise, PM starry twilight, and Christmas pine-gold theme), breathing halo, cat prop micro-animations, high-contrast `:focus-visible`, and `prefers-reduced-motion: reduce` overrides.
- `public/sw.js` — Bump `CACHE` from `niks-v6` to `niks-v7`.

---

## 7. What's Left to the Builder

- Exact SVG path details for the 8 cat ritual props inside `Mascot.tsx` (`viewBox="0 0 120 120"`).
- Exact responsive padding/sizing inside `RitualMode` for iPhone SE (375×667) through Pro Max (430×932) so the cat ring, product title, timer controls, and bottom CTA fit cleanly without awkward scrolling.
