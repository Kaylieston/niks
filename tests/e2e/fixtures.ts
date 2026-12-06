import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "better-auth/crypto";
import { test as base, expect, type Page } from "@playwright/test";

export { expect };
export function disposablePrisma() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl || !["localhost", "127.0.0.1", "[::1]"].includes(new URL(databaseUrl).hostname)) {
    throw new Error("E2E fixtures require an explicit loopback DATABASE_URL for a disposable test database.");
  }
  return new PrismaClient();
}

export async function signInFixture(page: Page, options: { id?: string; role?: string; name?: string } = {}) {
  const db = disposablePrisma();
  const id = options.id ?? randomUUID();
  const email = id + "@example.invalid";
  const password = "Local-fixture-password-34179";
  try {
    await db.user.upsert({
      where: { id },
      create: { id, email, name: options.name ?? "Reviewer", role: options.role ?? "user" },
      update: {},
    });
    await db.account.upsert({
      where: { id },
      create: { id, accountId: id, providerId: "credential", userId: id, password: await hashPassword(password) },
      update: {},
    });
  } finally { await db.$disconnect(); }
  await page.context().clearCookies();
  const ip = Array.from(randomUUID().slice(0, 8).match(/../g)!, (hex) => parseInt(hex, 16)).join(".");
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": ip });
  await page.goto("/sign-in");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("navigation")).toBeVisible();
}
export const test = base.extend<{ dashboard: Page }>({
  dashboard: async ({ page }, provide) => {
    await signInFixture(page);
    await provide(page);
  },
});
