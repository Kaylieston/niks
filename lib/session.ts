import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { apiError } from "./api-utils";
import { guardMutation } from "./request-security";
import { rateLimit } from "./rate-limit";
import { auth } from "./auth";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: string;
};

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth.api.getSession({ headers: await headers(), query: { disableCookieCache: true } })
    .catch((err) => {
      apiError(err, "Authentication temporarily unavailable");
      throw new Error("Authentication temporarily unavailable");
    });
  if (!session?.user) return null;
  const u = session.user;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: typeof u.role === "string" ? u.role : "user",
  };
}

export async function requireUser(req: NextRequest): Promise<
  { user: SessionUser; error: null } | { user: null; error: NextResponse }
> {
  const writing = req.method !== "GET" && req.method !== "HEAD";
  const denied = writing ? guardMutation(req) : null;
  if (denied) return { user: null, error: denied };
  const user = await getSessionUser();
  if (!user) {
    return {
      user: null,
      error: NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 }),
    };
  }
  const expected = req.headers.get("x-niks-account");
  if ((writing || expected !== null) && expected !== user.id) {
    return { user: null, error: NextResponse.json({ error: "Account changed" }, { status: 409 }) };
  }
  if (writing) {
    const limited = await rateLimit("account-write", user.id, 240).catch((err) => apiError(err));
    if (limited) return { user: null, error: limited };
  }
  return { user, error: null };
}

export async function requireAdmin(req: NextRequest): Promise<
  { user: SessionUser; error: null } | { user: null; error: NextResponse }
> {
  const res = await requireUser(req);
  if (res.error) return res;
  if (res.user.role !== "admin") {
    return {
      user: null,
      error: NextResponse.json({ error: "Chỉ quản trị viên mới có quyền này" }, { status: 403 }),
    };
  }
  return res;
}
