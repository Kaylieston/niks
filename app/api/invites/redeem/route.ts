import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { internalSignupToken, normalizeEmail, validateInvite } from "@/lib/invites";
import { prisma } from "@/lib/prisma";
import { ensureUserWorkspace } from "@/lib/workspace";

const REASON_MSG: Record<string, string> = {
  not_found: "Mã mời không tồn tại.",
  used: "Mã mời này đã được sử dụng.",
  expired: "Mã mời này đã hết hạn.",
  email_mismatch: "Mã mời này chỉ dành cho một địa chỉ email khác.",
};

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 60) : "";
  const email = typeof body?.email === "string" ? normalizeEmail(body.email) : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!code) return NextResponse.json({ error: "Thiếu mã mời." }, { status: 400 });
  if (!name) return NextResponse.json({ error: "Vui lòng nhập tên hiển thị." }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Email không hợp lệ." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "Mật khẩu cần ít nhất 8 ký tự." }, { status: 400 });
  }

  const now = new Date();
  // Đặt chỗ mã mời một cách nguyên tử để tránh dùng trùng khi gửi 2 request cùng lúc
  const claimed = await prisma.invite.updateMany({
    where: {
      code,
      usedAt: null,
      usedById: null,
      expiresAt: { gt: now },
      OR: [{ email: null }, { email }],
    },
    data: { usedAt: now },
  });

  if (claimed.count === 0) {
    const existing = await prisma.invite.findUnique({ where: { code } });
    const check = validateInvite(existing, email, now);
    const reason = check.ok ? "used" : (check.reason ?? "not_found");
    return NextResponse.json({ error: REASON_MSG[reason] ?? "Mã mời không hợp lệ.", reason }, { status: 400 });
  }

  const release = () =>
    prisma.invite.updateMany({ where: { code, usedById: null }, data: { usedAt: null } }).catch(() => null);

  let authRes: Response;
  try {
    const signUpHeaders = new Headers({
      "x-internal-signup": internalSignupToken(),
    });
    const ua = req.headers.get("user-agent");
    if (ua) signUpHeaders.set("user-agent", ua);
    const xff = req.headers.get("x-forwarded-for");
    if (xff) signUpHeaders.set("x-forwarded-for", xff);

    authRes = await auth.api.signUpEmail({
      body: { email, password, name },
      headers: signUpHeaders,
      asResponse: true,
    });
  } catch (err: unknown) {
    await release();
    const errObj = err as { body?: { message?: string }; message?: string } | null;
    const message = errObj?.body?.message || errObj?.message || "Không thể tạo tài khoản.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (!authRes.ok) {
    await release();
    const errBody = await authRes.json().catch(() => ({}));
    return NextResponse.json(
      { error: errBody?.message || "Email này đã có tài khoản hoặc không hợp lệ." },
      { status: authRes.status >= 400 && authRes.status < 500 ? authRes.status : 400 }
    );
  }

  const payload = await authRes.json().catch(() => ({}));
  const userId: string | undefined = payload?.user?.id;
  if (!userId) {
    await release();
    return NextResponse.json({ error: "Không lấy được thông tin tài khoản mới." }, { status: 500 });
  }

  await prisma.invite.update({ where: { code }, data: { usedById: userId } });
  await ensureUserWorkspace(userId);

  const res = NextResponse.json({ ok: true, user: payload.user }, { status: 201 });
  const setCookies = typeof authRes.headers.getSetCookie === "function" ? authRes.headers.getSetCookie() : [];
  for (const cookie of setCookies) res.headers.append("set-cookie", cookie);
  return res;
}
