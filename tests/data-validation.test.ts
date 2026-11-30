import assert from "node:assert/strict";
import test from "node:test";
import { isRoutineSteps } from "../lib/api-utils";
import { decodeSkinProfile } from "../lib/profile";

test("only an explicit empty list clears a section; every replacement step must be valid", () => {
  for (const input of [undefined, null, {}, "", [null], [{ p: " " }], [{ p: "ok" }, {}], [{ p: "ok", n: 3 }]]) {
    assert.equal(isRoutineSteps(input), false);
  }
  assert.equal(isRoutineSteps([]), true);
  assert.equal(isRoutineSteps([{ p: "first" }, { p: "second", n: "note" }]), true);
});

test("skin profiles round-trip through settings, including historical JSON strings", () => {
  const valid = { type: "dry", concerns: ["aging"], sensitivities: ["acids"], updated: "2026-11-30" };
  assert.deepEqual(decodeSkinProfile(valid), valid);
  assert.deepEqual(decodeSkinProfile(JSON.stringify(valid)), valid);
  for (const value of [null, "broken", "{}", [], { ...valid, type: "other" }, { ...valid, concerns: "aging" },
    { ...valid, sensitivities: [null] }, { ...valid, sensitivities: ["other"] }, { ...valid, updated: 42 }]) {
    assert.equal(decodeSkinProfile(value), null);
  }
});
