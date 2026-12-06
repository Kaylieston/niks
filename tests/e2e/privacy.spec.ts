import fs from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { TEST_LETTERS } from "../letter-fixture";
import { test, expect, signInFixture } from "./fixtures";

async function seedDevicePhotos(page: Page, owner: string) {
  await page.evaluate((userId) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("niks-local", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("photos", { keyPath: "id" }).createIndex("date", "date");
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("photos", "readwrite");
      const store = tx.objectStore("photos");
      const bytes = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0kAAAAAASUVORK5CYII="), (c) => c.charCodeAt(0));
      const common = { blob: new Blob([bytes], { type: "image/png" }), w: 1, h: 1, createdAt: 0 };
      store.add({ ...common, id: "before-auth", date: "2025-02-11" });
      store.add({ ...common, id: "owned", userId, date: "2025-02-12" });
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  }), owner);
}

async function deviceOwners(page: Page) {
  return page.evaluate(() => new Promise<Record<string, string | null>>((resolve, reject) => {
    const req = indexedDB.open("niks-local");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const rows = db.transaction("photos").objectStore("photos").getAll();
      rows.onerror = () => reject(rows.error);
      rows.onsuccess = () => {
        db.close();
        resolve(Object.fromEntries(rows.result.map((p) => [p.id, p.userId ?? null])));
      };
    };
  }));
}

async function progress(page: Page) {
  await page.getByRole("button", { name: /^(Tiến độ|Progress)$/ }).click();
}

test("a shared device shows only owned photos and migrates legacy photos solely for Kaylie", async ({ dashboard: page }) => {
  const guest = await (await page.request.get("/api/state")).json();
  expect(guest).not.toHaveProperty("personalLetters");
  expect(guest.canMigrateLegacyPhotos).toBe(false);
  const guestBootstrap = await page.request.get("/api/bootstrap?today=2026-12-06");
  await expect(guestBootstrap).toBeOK();
  expect((await guestBootstrap.json()).state).not.toHaveProperty("personalLetters");
  await seedDevicePhotos(page, guest.user.id);
  await progress(page);
  const oldPhoto = page.getByRole("button", { name: /· 11\/2$/ });
  const ownedPhoto = page.getByRole("button", { name: /· 12\/2$/ });
  await expect(ownedPhoto).toBeVisible();
  await expect(oldPhoto).toHaveCount(0);
  expect(await deviceOwners(page)).toEqual({ "before-auth": null, owned: guest.user.id });

  await signInFixture(page, { role: "admin", name: "Test Admin" });
  expect(await (await page.request.get("/api/state")).json()).not.toHaveProperty("personalLetters");
  await progress(page);
  await expect(page.getByText(/Take a bare-face photo|Chụp một ảnh mặt mộc/)).toBeVisible();
  expect(await deviceOwners(page)).toEqual({ "before-auth": null, owned: guest.user.id });

  await signInFixture(page, { id: "e2e-kaylie", role: "admin", name: "Kaylie" });
  const admin = await (await page.request.get("/api/state")).json();
  const adminBootstrap = await page.request.get("/api/bootstrap?today=2026-12-06");
  await expect(adminBootstrap).toBeOK();
  expect((await adminBootstrap.json()).state.personalLetters).toEqual(admin.personalLetters);
  expect(admin.canMigrateLegacyPhotos).toBe(true);
  expect(admin.personalLetters[24].bodyEn).toEqual(TEST_LETTERS[24].bodyEn);
  expect(admin.personalLetters[25].bodyVi).toEqual(TEST_LETTERS[25].bodyVi);
  await progress(page);
  await expect(oldPhoto).toBeVisible();
  await expect(ownedPhoto).toHaveCount(0);
  expect(await deviceOwners(page)).toEqual({ "before-auth": "e2e-kaylie", owned: guest.user.id });

  await page.getByRole("button", { name: /^(Sửa|Edit)$/ }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: /Xoá ảnh|Delete photo/ }).click();
  await expect(page.getByText(/Take a bare-face photo|Chụp một ảnh mặt mộc/)).toBeVisible();
  expect(await deviceOwners(page)).toEqual({ owned: guest.user.id });
});

test("revoked sessions return to sign-in and cannot retrieve state", async ({ dashboard: page }) => {
  const cookies = await page.context().cookies();
  await page.getByRole("button", { name: /^(Cài đặt|Settings)$/ }).click();
  await page.getByRole("button", { name: /^(Đăng xuất|Sign out)$/ }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.context().addCookies(cookies);
  expect((await page.request.get("/api/state")).status()).toBe(401);
  expect((await page.request.get("/api/bootstrap?today=2026-12-06")).status()).toBe(401);
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole("button", { name: /^(Đăng nhập|Sign in)$/ })).toBeVisible();
});

test("production client chunks omit personal letter content", async () => {
  const dir = path.resolve(".next/static/chunks");
  const files = (await fs.readdir(dir, { recursive: true })).filter((file) => file.endsWith(".js"));
  expect(files.length).toBeGreaterThan(0);
  for (const file of files) {
    const content = await fs.readFile(path.join(dir, file), "utf8");
    for (const letter of Object.values(TEST_LETTERS)) {
      for (const paragraph of [...letter.bodyEn, ...letter.bodyVi]) {
        expect(content.includes(paragraph), file).toBe(false);
      }
    }
  }
});

test("signing out in one tab invalidates the open dashboard in another tab", async ({ dashboard: page }) => {
  const other = await page.context().newPage();
  await other.goto("/");
  await expect(other.getByRole("navigation")).toBeVisible();
  await page.getByRole("button", { name: /^(Cài đặt|Settings)$/ }).click();
  await page.getByRole("button", { name: /^(Đăng xuất|Sign out)$/ }).click();
  await expect(other).toHaveURL(/\/sign-in$/);
  await expect(other.getByRole("navigation")).toHaveCount(0);
  await other.close();
});

test("browser mutations reject a foreign origin and a stale account", async ({ dashboard: page }) => {
  const state = await (await page.request.get("/api/state")).json();
  const origin = new URL(page.url()).origin;
  const data = { cycleStart: "2026-12-01" };
  expect((await page.request.put("/api/settings", {
    headers: { origin: "https://foreign.example", "x-niks-account": state.user.id }, data,
  })).status()).toBe(403);
  expect((await page.request.put("/api/settings", {
    headers: { origin, "x-niks-account": "stale-account" }, data,
  })).status()).toBe(409);
  await expect(await page.request.put("/api/settings", {
    headers: { origin, "x-niks-account": state.user.id }, data,
  })).toBeOK();
});

test("session and private data stay scoped to the authenticated account", async ({ dashboard: page, request }) => {
  const response = await request.get("/api/state");
  expect(response.status()).toBe(401);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect((await page.request.get("/api/invites")).status()).toBe(403);
  const first = await (await page.request.get("/api/state")).json();
  const product = first.products[0];
  await signInFixture(page);
  const second = await (await page.request.get("/api/state")).json();
  expect(second.user.id).not.toBe(first.user.id);
  expect(second.products.some((entry: { id: string }) => entry.id === product.id)).toBe(false);
  const headers = { origin: new URL(page.url()).origin, "x-niks-account": second.user.id };
  expect((await page.request.patch("/api/products/" + product.id, { headers, data: { name: "Denied" } })).status()).toBe(404);
  const auth = await (await page.request.get("/api/auth/get-session")).json();
  expect(auth.session).not.toHaveProperty("token");
  expect((await page.request.get("/_next/image?url=%2Ficons%2Ficon-192.png&w=640&q=75")).status()).toBe(404);
});
