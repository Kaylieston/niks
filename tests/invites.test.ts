import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  generateInviteCode,
  internalSignupToken,
  inviteExpiresAt,
  isValidInternalSignupToken,
  normalizeEmail,
  validateInvite,
} from "../lib/invites";
import { STARTER_PRODUCTS, buildStarterRoutines } from "../lib/workspace";

test("generateInviteCode returns distinct URL-safe tokens", () => {
  const a = generateInviteCode();
  const b = generateInviteCode();
  assert.notEqual(a, b);
  assert.match(a, /^[A-Za-z0-9_-]{20,}$/);
});

test("validateInvite enforces existence, single-use, expiry, and optional email lock", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  const future = inviteExpiresAt(now, 7);
  const past = new Date("2026-11-30T12:00:00Z");

  assert.deepEqual(validateInvite(null, "a@b.com", now), { ok: false, reason: "not_found" });

  assert.deepEqual(
    validateInvite({ code: "c1", email: null, usedAt: now, usedById: null, expiresAt: future }, "a@b.com", now),
    { ok: false, reason: "used" }
  );

  assert.deepEqual(
    validateInvite({ code: "c1", email: null, usedAt: null, usedById: "u1", expiresAt: future }, "a@b.com", now),
    { ok: false, reason: "used" }
  );

  assert.deepEqual(
    validateInvite({ code: "c1", email: null, usedAt: null, usedById: null, expiresAt: past }, "a@b.com", now),
    { ok: false, reason: "expired" }
  );

  assert.deepEqual(
    validateInvite({ code: "c1", email: "friend@example.com", usedAt: null, usedById: null, expiresAt: future }, "other@example.com", now),
    { ok: false, reason: "email_mismatch" }
  );

  assert.deepEqual(
    validateInvite({ code: "c1", email: "friend@example.com", usedAt: null, usedById: null, expiresAt: future }, "  FRIEND@Example.com ", now),
    { ok: true }
  );

  assert.deepEqual(
    validateInvite({ code: "c1", email: null, usedAt: null, usedById: null, expiresAt: future }, "anyone@example.com", now),
    { ok: true }
  );
});

test("normalizeEmail trims and lowercases", () => {
  assert.equal(normalizeEmail("  Kaylie@Example.COM "), "kaylie@example.com");
});

test("internalSignupToken verifies only matching secret tokens", () => {
  const secret = "test-secret-32-chars-minimum-value";
  const token = internalSignupToken(secret);
  assert.equal(isValidInternalSignupToken(token, secret), true);
  assert.equal(isValidInternalSignupToken("wrong", secret), false);
  assert.equal(isValidInternalSignupToken(token, "other-secret"), false);
  assert.equal(isValidInternalSignupToken(null, secret), false);
});

test("buildStarterRoutines creates 42 RoutineDays referencing only valid STARTER_PRODUCTS keys", () => {
  const routines = buildStarterRoutines();
  const validKeys = new Set(STARTER_PRODUCTS.map((p) => p.key));
  let dayCount = 0;

  for (const scope of ["face", "hair", "body"] as const) {
    for (const week of ["A", "B"] as const) {
      assert.equal(routines[scope][week].length, 7);
      for (const day of routines[scope][week]) {
        dayCount++;
        for (const sec of day.sections) {
          for (const [key] of sec.steps) {
            assert.ok(validKeys.has(key), `Unknown starter product key: ${key}`);
          }
        }
      }
    }
  }
  assert.equal(dayCount, 42);
});

test("public/sw.js bypasses auth and invite routes and bumps cache to niks-v6", () => {
  const sw = fs.readFileSync(path.join(process.cwd(), "public/sw.js"), "utf8");
  assert.match(sw, /const CACHE = "niks-v6"/);
  assert.match(sw, /\/api\/auth\//);
  assert.match(sw, /\/api\/invites\//);
  assert.match(sw, /res\.status === 401/);
});
