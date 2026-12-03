import { NextRequest, NextResponse } from "next/server";
import { APIError } from "better-auth/api";
import { apiError, readJson } from "@/lib/api-utils";
import { auth, createAuth } from "@/lib/auth";
import { digestInviteToken, internalSignupToken, isInviteToken, normalizeEmail } from "@/lib/invites";
import { prisma } from "@/lib/prisma";
import { inviteRateLimit } from "@/lib/rate-limit";
import { guardMutation } from "@/lib/request-security";
import { ensureUserWorkspace } from "@/lib/workspace";

export async function POST(req: NextRequest) {
  const denied = guardMutation(req);
  if (denied) return denied;
  const body = await readJson(req);
  const code = body?.code;
  const proof = isInviteToken(body?.proof) ? digestInviteToken(body.proof) : undefined;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? normalizeEmail(body.email) : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!isInviteToken(code) || !name || name.length > 60 || email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 128) {
    return NextResponse.json({ error: "Thông tin đăng ký không hợp lệ." }, { status: 400 });
  }

  try {
    const limited = await inviteRateLimit(req, "redeem");
    if (limited) return limited;
    const codeDigest = digestInviteToken(code);
    const created = await prisma.$transaction(async (tx) => {
      const now = new Date();
      // The conditional update and row lock serialize redemption with revocation.
      const claimed = await tx.invite.updateMany({
        where: {
          codeDigest, usedAt: null, usedById: null, revokedAt: null, expiresAt: { gt: now },
          OR: [{ email: null }, ...(proof ? [{ email, proofDigest: proof }] : [])],
        },
        data: { usedAt: now },
      });
      if (!claimed.count) return null;
      // Better Auth returns a synthetic user for a duplicate signup when auto-sign-in is disabled.
      if (await tx.user.findUnique({ where: { email }, select: { id: true } })) {
        throw new APIError("BAD_REQUEST", { message: "Signup unavailable" });
      }
      const created = await createAuth(tx).api.signUpEmail({
        body: { email, password, name },
        headers: new Headers({ "x-internal-signup": internalSignupToken() }),
      });
      if (!await tx.user.findUnique({ where: { id: created.user.id }, select: { id: true } })) {
        throw new APIError("BAD_REQUEST", { message: "Signup unavailable" });
      }
      // A bound invitation required a proof delivered separately to this mailbox.
      if (proof) {
        const verified = await tx.invite.updateMany({
          where: { codeDigest, email, proofDigest: proof }, data: { proofDigest: null },
        });
        if (verified.count) await tx.user.update({
          where: { id: created.user.id }, data: { emailVerified: true },
        });
      }
      await tx.invite.update({ where: { codeDigest }, data: { usedById: created.user.id } });
      await ensureUserWorkspace(created.user.id, tx);
      return true;
    }, { timeout: 15_000 });

    if (!created) return NextResponse.json({ error: "Mã mời hoặc mã xác minh không hợp lệ." }, { status: 400 });

    // Session issuance happens after the invite, account and workspace commit.
    const signedIn = await auth.api.signInEmail({
      body: { email, password },
      headers: req.headers,
      asResponse: true,
    }).catch(() => null);
    const res = NextResponse.json({ ok: true, signedIn: Boolean(signedIn?.ok) }, { status: 201 });
    for (const cookie of signedIn?.headers.getSetCookie() ?? []) res.headers.append("set-cookie", cookie);
    return res;
  } catch (err) {
    if (err instanceof APIError && err.statusCode >= 400 && err.statusCode < 500) {
      return NextResponse.json({ error: "Không thể tạo tài khoản." }, { status: 400 });
    }
    return apiError(err);
  }
}
