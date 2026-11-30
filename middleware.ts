import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

const PUBLIC_PATHS = ["/sign-in", "/sign-up"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasCookie = Boolean(getSessionCookie(request));
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!hasCookie && !isPublic) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }
  if (hasCookie && pathname === "/sign-in") {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Bỏ qua API (API tự trả 401 JSON), tài nguyên Next.js, service worker và file tĩnh PWA
    "/((?!api/|_next/|sw\\.js$|manifest\\.webmanifest$|favicon\\.png$|icons/|bg/).*)",
  ],
};
