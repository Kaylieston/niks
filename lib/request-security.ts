import { NextRequest, NextResponse } from "next/server";

export function applicationOrigin(fallback?: string): string | undefined {
  const configured = process.env.BETTER_AUTH_URL ||
    (process.env.VERCEL_URL ? "https://" + process.env.VERCEL_URL : undefined);
  try {
    const url = new URL(configured || fallback || "");
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return undefined;
    if (url.protocol === "https:") return configured ? url.origin : undefined;
    if (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
      return url.origin;
    }
  } catch { /* Missing or invalid configuration. */ }
}

export function guardMutation(req: NextRequest, json = req.method !== "DELETE") {
  const origin = applicationOrigin(req.nextUrl.origin);
  if (!origin || req.headers.get("origin") !== origin || req.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ error: "Origin not allowed" }, { status: 403 });
  }
  if (json && req.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
    return NextResponse.json({ error: "Expected application/json" }, { status: 415 });
  }
  return null;
}
