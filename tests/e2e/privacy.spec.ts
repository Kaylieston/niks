import fs from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { ADVENT_LETTERS } from "../../lib/advent-letters";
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
  await seedDevicePhotos(page, guest.user.id);
  await progress(page);
  const oldPhoto = page.getByRole("button", { name: /· 11\/2$/ });
  const ownedPhoto = page.getByRole("button", { name: /· 12\/2$/ });
  await expect(ownedPhoto).toBeVisible();
  await expect(oldPhoto).toHaveCount(0);
  expect(await deviceOwners(page)).toEqual({ "before-auth": null, owned: guest.user.id });

  await signInFixture(page, { role: "admin", name: "Test Admin" });
  await progress(page);
  await expect(page.getByText(/Take a bare-face photo|Chụp một ảnh mặt mộc/)).toBeVisible();
  expect(await deviceOwners(page)).toEqual({ "before-auth": null, owned: guest.user.id });

  await signInFixture(page, { id: "e2e-kaylie", role: "admin", name: "Kaylie" });
  const admin = await (await page.request.get("/api/state")).json();
  expect(admin.canMigrateLegacyPhotos).toBe(true);
  expect(admin.personalLetters[24].bodyEn).toEqual(ADVENT_LETTERS[24].bodyEn);
  expect(admin.personalLetters[25].bodyVi).toEqual(ADVENT_LETTERS[25].bodyVi);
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
    for (const letter of Object.values(ADVENT_LETTERS)) {
      for (const paragraph of [...letter.bodyEn, ...letter.bodyVi]) {
        expect(content.includes(paragraph), file).toBe(false);
      }
    }
  }
});
