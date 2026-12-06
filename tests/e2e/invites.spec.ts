import { randomUUID } from "node:crypto";
import { digestInviteToken, generateInviteCode } from "../../lib/invites";
import { disposablePrisma, expect, signInFixture, test } from "./fixtures";

test("a bound invite requires mailbox proof and provisions at most one account", async ({ page, request }) => {
  await signInFixture(page, { role: "admin" });
  const admin = (await (await page.request.get("/api/state")).json()).user;
  const origin = new URL(page.url()).origin;
  const code = generateInviteCode();
  const proof = generateInviteCode();
  const email = randomUUID() + "@example.invalid";
  const db = disposablePrisma();
  try {
    const invite = await db.invite.create({
      data: {
        codeDigest: digestInviteToken(code), proofDigest: digestInviteToken(proof), email,
        expiresAt: new Date(Date.now() + 300_000), createdById: admin.id,
      },
    });
    const check = await request.post("/api/invites/check", { headers: { origin }, data: { code } });
    expect(await check.json()).toEqual({ valid: true, emailLocked: true });
    const data = { code, email, name: "Invited reviewer", password: randomUUID() };
    const redeem = (values: typeof data & { proof?: string }) =>
      request.post("/api/invites/redeem", { headers: { origin }, data: values });
    expect((await redeem(data)).status()).toBe(400);
    expect(await db.user.count({ where: { email } })).toBe(0);
    const responses = await Promise.all([redeem({ ...data, proof }), redeem({ ...data, proof })]);
    expect(responses.map((res) => res.status()).sort()).toEqual([201, 400]);
    expect(await responses.find((res) => res.status() === 201)?.json()).toEqual({ ok: true, signedIn: true });
    const user = await db.user.findUniqueOrThrow({ where: { email } });
    expect(await db.routineDay.count({ where: { userId: user.id } })).toBe(42);
    expect(await db.invite.findUnique({ where: { id: invite.id } })).toMatchObject({
      usedById: user.id, proofDigest: null,
    });
    expect((await request.get("/api/state")).status()).toBe(200);
  } finally {
    await db.$disconnect();
  }
});

test("failed signup rolls the invite claim back", async ({ page, request }) => {
  await signInFixture(page, { role: "admin" });
  const admin = (await (await page.request.get("/api/state")).json()).user;
  const origin = new URL(page.url()).origin;
  const code = generateInviteCode();
  const db = disposablePrisma();
  try {
    const invite = await db.invite.create({
      data: { codeDigest: digestInviteToken(code), expiresAt: new Date(Date.now() + 300_000), createdById: admin.id },
    });
    const response = await request.post("/api/invites/redeem", {
      headers: { origin }, data: { code, email: admin.email, name: "Duplicate", password: randomUUID() },
    });
    expect(response.status()).toBe(400);
    expect(await db.invite.findUnique({ where: { id: invite.id } })).toMatchObject({ usedAt: null, usedById: null });
  } finally {
    await db.$disconnect();
  }
});

test("revocation and redemption produce one durable outcome", async ({ page, request }) => {
  await signInFixture(page, { role: "admin" });
  const admin = (await (await page.request.get("/api/state")).json()).user;
  const origin = new URL(page.url()).origin;
  const headers = { origin, "x-niks-account": admin.id };
  const created = await page.request.post("/api/invites", { headers, data: {} });
  expect(created.status()).toBe(201);
  const invite = await created.json();
  const url = new URL(invite.url);
  expect(url.search).toBe("");
  const code = new URLSearchParams(url.hash.slice(1)).get("code");
  expect(code).toBeTruthy();
  const email = randomUUID() + "@example.invalid";
  const [redeemed, revoked] = await Promise.all([
    request.post("/api/invites/redeem", {
      headers: { origin }, data: { code, email, name: "Reviewer", password: randomUUID() },
    }),
    page.request.delete("/api/invites/" + invite.id, { headers }),
  ]);
  const db = disposablePrisma();
  try {
    const row = await db.invite.findUniqueOrThrow({ where: { id: invite.id } });
    if (redeemed.status() === 201) {
      expect(revoked.status()).toBe(404);
      expect(row.usedById).toBeTruthy();
      expect(row.revokedAt).toBeNull();
    } else {
      expect(redeemed.status()).toBe(400);
      expect(revoked.status()).toBe(200);
      expect(row.usedAt).toBeNull();
      expect(row.revokedAt).toBeTruthy();
      expect(await db.user.count({ where: { email } })).toBe(0);
    }
  } finally {
    await db.$disconnect();
  }
});

test("an open invite link is scrubbed from the address bar before browser signup", async ({ page }) => {
  await signInFixture(page, { role: "admin" });
  const admin = (await (await page.request.get("/api/state")).json()).user;
  const origin = new URL(page.url()).origin;
  const issued = await page.request.post("/api/invites", {
    headers: { origin, "x-niks-account": admin.id }, data: {},
  });
  expect(issued.status()).toBe(201);
  const link = (await issued.json()).url;
  await page.context().clearCookies();
  await page.goto(link);
  await expect(page).toHaveURL(origin + "/sign-up");
  await page.getByLabel("Tên của bạn").fill("Browser reviewer");
  await page.getByLabel("Email", { exact: true }).fill(randomUUID() + "@example.invalid");
  await page.getByLabel("Mật khẩu (tối thiểu 8 ký tự)").fill(randomUUID());
  await page.getByRole("button", { name: "Tạo tài khoản" }).click();
  await expect(page.getByRole("navigation")).toBeVisible();
});
