import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { advent3DPositions, treeRadiusAtY } from "../lib/advent-3d";
import { CAROLS, getMusicScope, midiToHz, musicBox } from "../lib/music-box";

test("advent3DPositions places 25 well-spaced 3D ornaments with Day 25 at peak", () => {
  const slots = advent3DPositions();
  assert.equal(slots.length, 25);
  assert.deepEqual(slots.map((s) => s.day), Array.from({ length: 25 }, (_, i) => i + 1));

  const star = slots[24];
  assert.equal(star.day, 25);
  assert.equal(star.x, 0);
  assert.equal(star.z, 0);
  assert.equal(star.shape, "star");
  assert.ok(star.y > 1.5);

  for (let i = 0; i < 24; i++) {
    const s = slots[i];
    const radial = Math.hypot(s.x, s.z);
    assert.ok(radial > treeRadiusAtY(s.y), `Day ${s.day} sits outside pine surface`);
    for (let j = i + 1; j < 25; j++) {
      const b = slots[j];
      const dist = Math.hypot(s.x - b.x, s.y - b.y, s.z - b.z);
      assert.ok(dist >= 0.35, `Days ${s.day} & ${b.day} too close in 3D (${dist.toFixed(2)})`);
    }
  }
});

test("Christmas Music Box defines 5 valid bilingual carols and is SSR-safe", () => {
  assert.equal(CAROLS.length, 5);
  for (const c of CAROLS) {
    assert.ok(c.id.length > 0);
    assert.ok(c.titleVi.trim().length > 0 && c.titleEn.trim().length > 0);
    assert.ok(c.bpm >= 60 && c.bpm <= 140);
    assert.ok(c.notes.length >= 20, `${c.id} has substantial melody`);
    for (const n of c.notes) {
      assert.ok(n.midi.length >= 1);
      assert.ok(n.beats > 0);
      for (const m of n.midi) assert.ok(m >= 48 && m <= 88);
    }
  }

  assert.equal(Math.round(midiToHz(69)), 440);
  assert.ok(Math.abs(midiToHz(60) - 261.63) < 0.05);
  assert.equal(getMusicScope(), "advent");

  assert.doesNotThrow(() => {
    assert.equal(musicBox.start(), false);
    assert.equal(musicBox.selectCarol(2).id, CAROLS[2].id);
    musicBox.nextCarol();
    musicBox.prevCarol();
    musicBox.pause();
  });
});

test("static contracts: SW cache niks-v8, dynamic three import, pine occlusion raycast, and reduced-motion music pulse", () => {
  const sw = fs.readFileSync(path.join(process.cwd(), "public/sw.js"), "utf8");
  assert.match(sw, /niks-v8/);

  const tree3d = fs.readFileSync(path.join(process.cwd(), "components/AdventTree3D.tsx"), "utf8");
  assert.match(tree3d, /import\("three"\)/);
  assert.doesNotMatch(tree3d, /^import\s+.*from\s+["']three["']/m);
  assert.match(tree3d, /pineMeshes/);
  assert.match(tree3d, /forceContextLoss/);

  const css = fs.readFileSync(path.join(process.cwd(), "app/christmas.css"), "utf8");
  const rmIdx = css.indexOf("@media (prefers-reduced-motion: reduce)");
  assert.ok(rmIdx > 0);
  assert.match(css.slice(rmIdx), /\.xmas-musicbtn/);
});
