import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { guardMutation } from "../lib/request-security";
import { isDateKey, isRoutineSteps, readJson } from "../lib/api-utils";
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

test("calendar dates and bounded routine replacements reject invalid input", () => {
  assert.equal(isDateKey("2024-02-29"), true);
  assert.equal(isDateKey("2026-02-29"), false);
  assert.equal(isDateKey("2026-12-32"), false);
  assert.equal(isRoutineSteps(Array.from({ length: 101 }, () => ({ p: "product" }))), false);
});


test("browser write guard requires the canonical origin and JSON media type", (t) => {
  const previous = process.env.BETTER_AUTH_URL;
  process.env.BETTER_AUTH_URL = "https://niks.example";
  t.after(() => {
    if (previous === undefined) delete process.env.BETTER_AUTH_URL;
    else process.env.BETTER_AUTH_URL = previous;
  });
  const request = (origin: string, type: string, site = "same-origin") => new NextRequest("https://niks.example/api/checks", {
    method: "POST", headers: { origin, "content-type": type, "sec-fetch-site": site },
  });
  assert.equal(guardMutation(request("https://niks.example", "application/json; charset=UTF-8")), null);
  assert.equal(guardMutation(request("https://sibling.example", "application/json", "same-site"))?.status, 403);
  assert.equal(guardMutation(request("https://niks.example", "text/plain"))?.status, 415);
});

test("bounded JSON reads reject larger payloads and arrays", async () => {
  const request = (body: string) => new NextRequest("http://localhost/api/products", { method: "POST", body });
  assert.deepEqual(await readJson(request(JSON.stringify({ name: "Đơn giản" }))), { name: "Đơn giản" });
  assert.equal(await readJson(request(JSON.stringify({ name: "x".repeat(64 * 1024) }))), null);
  assert.equal(await readJson(request("[]")), null);
});
