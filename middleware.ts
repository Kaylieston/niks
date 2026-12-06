import { NextRequest, NextResponse } from "next/server";
import { applicationOrigin } from "./lib/request-security";
import { getSessionCookie } from "better-auth/cookies";

const PUBLIC_PATHS = ["/sign-in", "/sign-up"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasCookie = Boolean(getSessionCookie(request));
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!hasCookie && !isPublic) {
    const origin = applicationOrigin(request.nextUrl.origin);
    return origin ? NextResponse.redirect(new URL("/sign-in", origin)) : new NextResponse(null, { status: 421 });
  }
  if (pathname !== "/" && !PUBLIC_PATHS.includes(pathname)) return NextResponse.next();

  const nonce = btoa(crypto.randomUUID());
  const development = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'nonce-" + nonce + "'" + (development ? " 'unsafe-eval'" : ""),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "connect-src 'self'" + (development ? " ws: wss:" : ""),
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join("; ");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    // Bỏ qua API (API tự trả 401 JSON), tài nguyên Next.js, service worker và file tĩnh PWA
    "/((?!api/|_next/|sw\\.js$|offline\\.html$|manifest\\.webmanifest$|favicon\\.png$|icons/|bg/).*)",
  ],
};
