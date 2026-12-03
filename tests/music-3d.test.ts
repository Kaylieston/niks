import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { advent3DPositions, treeRadiusAtY } from "../lib/advent-3d";
import { createOrnamentFactory } from "../lib/ornament-3d";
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

test("Christmas Music Box defines 5 extended 3-voice bilingual carols spanning >25 unique pitches and is SSR-safe", () => {
  assert.equal(CAROLS.length, 5);
  const allPitches = new Set<number>();
  for (const c of CAROLS) {
    assert.ok(c.id.length > 0);
    assert.ok(c.titleVi.trim().length > 0 && c.titleEn.trim().length > 0);
    assert.ok(c.bpm >= 60 && c.bpm <= 140);
    assert.ok(c.notes.length >= 45, `${c.id} has full extended arrangement (${c.notes.length} events)`);
    let hasHarp = false;
    let hasPad = false;
    for (const n of c.notes) {
      assert.ok(n.melody.length >= 1);
      assert.ok(n.beats > 0);
      for (const m of n.melody) { assert.ok(m >= 40 && m <= 96); allPitches.add(m); }
      if (n.harp?.length) {
        hasHarp = true;
        for (const m of n.harp) { assert.ok(m >= 36 && m <= 96); allPitches.add(m); }
      }
      if (n.pad?.length) {
        hasPad = true;
        for (const m of n.pad) { assert.ok(m >= 36 && m <= 96); allPitches.add(m); }
      }
    }
    assert.ok(hasHarp && hasPad, `${c.id} includes all 3 voices (melody, harp, pad)`);
  }
  assert.ok(allPitches.size >= 25, `Extended multi-octave note range (${allPitches.size} unique pitches)`);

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

test("Bethlehem topper star is upright with its concave bottom notch anchored at local y ≈ 0", async () => {
  const THREE = await import("three");
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };
  try {
    const factory = createOrnamentFactory(THREE, track);
    const group = factory.buildOrnament("bethlehem");
    const starMesh = group.children[0] as InstanceType<typeof THREE.Mesh>;
    const pos = starMesh.geometry.attributes.position;

    let maxY = -Infinity;
    let maxYX = 0;
    let minY = Infinity;
    let minCenterY = Infinity;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      if (y > maxY) {
        maxY = y;
        maxYX = x;
      }
      if (y < minY) minY = y;
      if (Math.abs(x) < 0.015 && y < minCenterY) minCenterY = y;
    }

    // Single upright peak centered at x = 0 above the star body
    assert.ok(Math.abs(maxYX) < 0.02, `top peak should be centered at x≈0 (got ${maxYX.toFixed(4)})`);
    assert.ok(maxY > 0.38, `top peak should reach above star center (got ${maxY.toFixed(4)})`);
    // Concave bottom notch at x ≈ 0 sits near local y = 0, while the two lower legs extend below it
    assert.ok(Math.abs(minCenterY) < 0.03, `bottom concave notch should sit near y=0 (got ${minCenterY.toFixed(4)})`);
    assert.ok(minY < -0.09, `bottom two star points should extend below the concave notch (got ${minY.toFixed(4)})`);
  } finally {
    disposables.forEach((d) => d.dispose());
  }
});

test("static contracts: SW cache niks-v8+, dynamic three import, pine occlusion raycast, and reduced-motion music pulse", () => {
  const sw = fs.readFileSync(path.join(process.cwd(), "public/sw.js"), "utf8");
  assert.match(sw, /niks-v(?:[89]|\d{2,})/);

  const tree3d = fs.readFileSync(path.join(process.cwd(), "components/AdventTree3D.tsx"), "utf8");
  assert.match(tree3d, /import\("three"\)/);
  assert.doesNotMatch(tree3d, /^import\s+.*from\s+["']three["']/m);
  assert.match(tree3d, /pineMeshes/);
  assert.match(tree3d, /forceContextLoss/);
  assert.match(tree3d, /PMREMGenerator/);
  assert.match(tree3d, /PCFSoftShadowMap/);
  assert.match(tree3d, /createOrnamentFactory/);
  assert.match(tree3d, /makePineBarkNormalTexture/);
  // Topper star must stay locked to treeGroup so it rotates with the Christmas tree
  assert.doesNotMatch(tree3d, /n\.ornGroup\.rotation\.y\s*=\s*-treeGroup\.rotation\.y/);

  const orn3d = fs.readFileSync(path.join(process.cwd(), "lib/ornament-3d.ts"), "utf8");
  for (const k of ["candle", "star", "dove", "angel", "wreath", "lantern", "bell", "manger", "heart", "crown", "snowflake", "pine", "scroll", "cocoa", "olive", "shepherd", "music", "chalet", "moonstar", "ribbon", "gift", "catstar", "gingerbread", "evecandle", "bethlehem"]) {
    assert.match(orn3d, new RegExp(`case "${k}":`), `3D figurine exists for ${k}`);
  }

  const css = fs.readFileSync(path.join(process.cwd(), "app/christmas.css"), "utf8");
  const hintBlock = css.slice(css.indexOf(".advent-3d-hint"), css.indexOf(".advent-tree-candles.is-3d-candles"));
  assert.match(hintBlock, /white-space:\s*nowrap/);
  const rmIdx = css.indexOf("@media (prefers-reduced-motion: reduce)");
  assert.ok(rmIdx > 0);
  assert.match(css.slice(rmIdx), /\.xmas-musicbtn/);

  const advent = fs.readFileSync(path.join(process.cwd(), "components/Advent.tsx"), "utf8");
  assert.doesNotMatch(advent, /⏭|🔔|🔕|❚❚/);
  assert.match(advent, /<G name="skipNext"/);
});
