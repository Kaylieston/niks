import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "./auth";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: string;
};

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth.api.getSession({ headers: await headers(), query: { disableCookieCache: true } });
  if (!session?.user) return null;
  const u = session.user;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: typeof u.role === "string" ? u.role : "user",
  };
}

export async function requireUser(): Promise<
  { user: SessionUser; error: null } | { user: null; error: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      user: null,
      error: NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 }),
    };
  }
  return { user, error: null };
}

export async function requireAdmin(): Promise<
  { user: SessionUser; error: null } | { user: null; error: NextResponse }
> {
  const res = await requireUser();
  if (res.error) return res;
  if (res.user.role !== "admin") {
    return {
      user: null,
      error: NextResponse.json({ error: "Chỉ quản trị viên mới có quyền này" }, { status: 403 }),
    };
  }
  return res;
}
