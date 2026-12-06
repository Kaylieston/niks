import crypto from "node:crypto";

export const INVITE_TTL_DAYS = 7;

export type InviteRecord = {
  revokedAt?: Date | null;
  email: string | null;
  usedAt: Date | null;
  usedById: string | null;
  expiresAt: Date;
};

export type InviteCheckResult = {
  ok: boolean;
  reason?: "not_found" | "used" | "expired" | "email_mismatch";
};

export function generateInviteCode(): string {
  return crypto.randomBytes(16).toString("base64url");
}

export function digestInviteToken(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function isInviteToken(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{22}$/.test(value);
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function inviteExpiresAt(now: Date = new Date(), days: number = INVITE_TTL_DAYS): Date {
  return new Date(now.getTime() + days * 86_400_000);
}

/** Kiểm tra tính hợp lệ của lời mời (thuần logic, không gọi DB). */
export function validateInvite(
  invite: InviteRecord | null | undefined,
  email?: string | null,
  now: Date = new Date()
): InviteCheckResult {
  if (!invite || invite.revokedAt) return { ok: false, reason: "not_found" };
  if (invite.usedAt || invite.usedById) return { ok: false, reason: "used" };
  if (invite.expiresAt.getTime() <= now.getTime()) return { ok: false, reason: "expired" };
  if (invite.email && email) {
    if (normalizeEmail(invite.email) !== normalizeEmail(email)) {
      return { ok: false, reason: "email_mismatch" };
    }
  }
  return { ok: true };
}

/** Mã nội bộ dẫn xuất từ BETTER_AUTH_SECRET để chỉ route /api/invites/redeem và script migration được gọi signUpEmail. */
export function internalSignupToken(secret: string | undefined = process.env.BETTER_AUTH_SECRET): string {
  if (!secret) throw new Error("BETTER_AUTH_SECRET is not set");
  return crypto.createHmac("sha256", secret).update("niks-internal-signup-v1").digest("hex");
}

export function isValidInternalSignupToken(
  provided: string | null | undefined,
  secret: string | undefined = process.env.BETTER_AUTH_SECRET
): boolean {
  if (!provided || !secret) return false;
  const expected = internalSignupToken(secret);
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
