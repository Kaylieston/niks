import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { attachIosHapticOverlay, installIosHaptics } from "../lib/haptics";
import { installZoomGuard } from "../lib/zoom-guard";

type DomWindow = Window & typeof globalThis;
const require = createRequire(import.meta.url);
const { JSDOM } = require("jsdom") as { JSDOM: new (html: string) => { window: DomWindow } };

function makeTouchEvent(
  win: DomWindow,
  type: "touchstart" | "touchmove" | "touchend",
  touches: Array<{ clientX: number; clientY: number }>,
  changedTouches = touches,
) {
  const ev = new win.Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(ev, "touches", { value: touches });
  Object.defineProperty(ev, "changedTouches", { value: changedTouches });
  return ev;
}

test("zoom guard blocks two-finger pinch, Safari gestures, Ctrl+wheel, and dblclick without blocking single-finger scroll or rapid button taps", () => {
  const dom = new JSDOM(`<!doctype html><html><body><div id="bg">Hello</div><button id="btn">Tap</button></body></html>`);
  const win = dom.window;
  const doc = win.document;
  const cleanup = installZoomGuard(doc);

  try {
    // Two-finger pinch start and move are prevented
    const pinchStart = makeTouchEvent(win, "touchstart", [
      { clientX: 100, clientY: 100 },
      { clientX: 200, clientY: 200 },
    ]);
    doc.body.dispatchEvent(pinchStart);
    assert.equal(pinchStart.defaultPrevented, true);

    const pinchMove = makeTouchEvent(win, "touchmove", [
      { clientX: 80, clientY: 80 },
      { clientX: 220, clientY: 220 },
    ]);
    doc.body.dispatchEvent(pinchMove);
    assert.equal(pinchMove.defaultPrevented, true);

    // Single-finger scroll is NOT prevented
    const singleStart = makeTouchEvent(win, "touchstart", [{ clientX: 100, clientY: 100 }]);
    const singleMove = makeTouchEvent(win, "touchmove", [{ clientX: 100, clientY: 160 }]);
    doc.body.dispatchEvent(singleStart);
    doc.body.dispatchEvent(singleMove);
    assert.equal(singleStart.defaultPrevented, false);
    assert.equal(singleMove.defaultPrevented, false);

    // Safari gesturestart / gesturechange / gestureend are prevented
    for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
      const g = new win.Event(type, { bubbles: true, cancelable: true });
      doc.body.dispatchEvent(g);
      assert.equal(g.defaultPrevented, true, `${type} should be prevented`);
    }

    // dblclick is prevented
    const dbl = new win.MouseEvent("dblclick", { bubbles: true, cancelable: true });
    doc.getElementById("bg")!.dispatchEvent(dbl);
    assert.equal(dbl.defaultPrevented, true);

    // Ctrl+wheel (trackpad pinch) is prevented, normal wheel is not
    const ctrlWheel = new win.WheelEvent("wheel", { bubbles: true, cancelable: true, ctrlKey: true, deltaY: -10 });
    const normalWheel = new win.WheelEvent("wheel", { bubbles: true, cancelable: true, ctrlKey: false, deltaY: 40 });
    doc.body.dispatchEvent(ctrlWheel);
    doc.body.dispatchEvent(normalWheel);
    assert.equal(ctrlWheel.defaultPrevented, true);
    assert.equal(normalWheel.defaultPrevented, false);

    // Rapid double-tap on non-interactive background prevents double-tap zoom
    const bg = doc.getElementById("bg")!;
    bg.dispatchEvent(makeTouchEvent(win, "touchstart", [{ clientX: 50, clientY: 50 }]));
    const tap1 = makeTouchEvent(win, "touchend", [], [{ clientX: 50, clientY: 50 }]);
    bg.dispatchEvent(tap1);
    assert.equal(tap1.defaultPrevented, false);

    bg.dispatchEvent(makeTouchEvent(win, "touchstart", [{ clientX: 52, clientY: 51 }]));
    const tap2 = makeTouchEvent(win, "touchend", [], [{ clientX: 52, clientY: 51 }]);
    bg.dispatchEvent(tap2);
    assert.equal(tap2.defaultPrevented, true);

    // Rapid double-tap on a button does NOT prevent touchend (so rapid clicks still fire)
    const btn = doc.getElementById("btn")!;
    btn.dispatchEvent(makeTouchEvent(win, "touchstart", [{ clientX: 10, clientY: 10 }]));
    btn.dispatchEvent(makeTouchEvent(win, "touchend", [], [{ clientX: 10, clientY: 10 }]));
    btn.dispatchEvent(makeTouchEvent(win, "touchstart", [{ clientX: 10, clientY: 10 }]));
    const btnTap2 = makeTouchEvent(win, "touchend", [], [{ clientX: 10, clientY: 10 }]);
    btn.dispatchEvent(btnTap2);
    assert.equal(btnTap2.defaultPrevented, false);
  } finally {
    cleanup();
  }
});

test("iOS haptic overlay attaches transparent label + hidden switch, fires button click once, preserves form submit, and re-attaches after textContent updates", async () => {
  const dom = new JSDOM(`<!doctype html><html><body>
    <button id="plain" type="button">Tap me</button>
    <button id="optout" type="button" data-no-haptic>No haptic</button>
    <button id="nested" type="button"><input type="date" /></button>
    <form id="f"><button id="sub" type="submit">Save</button></form>
  </body></html>`);
  const win = dom.window;
  const doc = win.document;

  const cleanup = installIosHaptics(doc, true);
  try {
    const plain = doc.getElementById("plain") as HTMLButtonElement;
    const optout = doc.getElementById("optout") as HTMLButtonElement;
    const nested = doc.getElementById("nested") as HTMLButtonElement;
    const sub = doc.getElementById("sub") as HTMLButtonElement;
    const form = doc.getElementById("f") as HTMLFormElement;

    const label = plain.querySelector(":scope > label[data-haptic-trigger]") as HTMLLabelElement | null;
    assert.ok(label, "plain button receives haptic label overlay");
    const sw = label!.querySelector('input[type="checkbox"][switch]') as HTMLInputElement | null;
    assert.ok(sw, "overlay contains native switch input");
    assert.equal(sw!.style.visibility, "hidden");
    assert.equal(sw!.hasAttribute("tabindex"), false, "must not set tabindex so focus does not jump");
    assert.equal(label!.getAttribute("aria-hidden"), "true");

    // Opt-out and nested interactive buttons are skipped
    assert.equal(optout.querySelector("[data-haptic-trigger]"), null);
    assert.equal(nested.querySelector("[data-haptic-trigger]"), null);

    // Clicking the overlay toggles the switch AND fires button click exactly once (no double click)
    let btnClicks = 0;
    let switchClicks = 0;
    plain.addEventListener("click", () => { btnClicks += 1; });
    sw!.addEventListener("click", () => { switchClicks += 1; });
    label!.click();
    assert.equal(btnClicks, 1);
    assert.equal(switchClicks, 1);

    // Calling attach twice does not duplicate the overlay
    assert.equal(attachIosHapticOverlay(plain), false);
    assert.equal(plain.querySelectorAll(":scope > [data-haptic-trigger]").length, 1);

    // Dynamic buttons added later receive overlays via MutationObserver
    const dynamicBtn = doc.createElement("button");
    dynamicBtn.textContent = "Dynamic";
    doc.body.appendChild(dynamicBtn);
    await new Promise((r) => setTimeout(r, 0));
    assert.ok(dynamicBtn.querySelector(":scope > label[data-haptic-trigger]"));

    // Updating button.textContent (React single-text-child update) automatically re-attaches the overlay
    dynamicBtn.textContent = "Updated";
    await new Promise((r) => setTimeout(r, 0));
    assert.ok(dynamicBtn.querySelector(":scope > label[data-haptic-trigger]"));

    // Submit button inside form still triggers submit once even if native default action was absorbed
    let submits = 0;
    form.requestSubmit = () => {
      submits += 1;
    };
    const subLabel = sub.querySelector(":scope > label[data-haptic-trigger]") as HTMLLabelElement;
    assert.ok(subLabel);
    subLabel.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(submits, 1);
  } finally {
    cleanup();
  }

  // Cleanup removes injected overlays
  assert.equal(doc.querySelectorAll("[data-haptic-trigger]").length, 0);
});

test("CSS zoom-guard and mobile input font-size contracts hold without violating viewport accessibility", () => {
  const css = fs.readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
  assert.match(css, /html,\s*body\s*\{[^}]*touch-action:\s*pan-x pan-y/);
  assert.match(css, /\[data-haptic-trigger\]/);
  assert.match(css, /textarea\s*\{[^}]*font-size:\s*16px/);
  assert.match(css, /\.date-input\s*\{[^}]*font-size:\s*16px/);
  assert.match(css, /\.auth-form input\s*\{[^}]*font-size:\s*16px/);

  const layout = fs.readFileSync(path.join(process.cwd(), "app/layout.tsx"), "utf8");
  assert.match(layout, /<MobileGuards\s*\/>/);
  // Keep WCAG viewport accessibility compliant (no userScalable: false / maximumScale: 1)
  assert.doesNotMatch(layout, /userScalable:\s*false/);
  assert.doesNotMatch(layout, /maximumScale:\s*1\b/);
});
