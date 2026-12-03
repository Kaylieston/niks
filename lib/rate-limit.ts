import { createHash, randomUUID } from "node:crypto";
import { isIP } from "node:net";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "./prisma";

export const trustedIpHeader = process.env.VERCEL ? "x-vercel-forwarded-for" : process.env.TRUSTED_CLIENT_IP_HEADER;

export async function rateLimit(scope: string, identity: string, max: number) {
  const key = "niks:" + scope + ":" + createHash("sha256").update(identity).digest("hex");
  const now = Date.now();
  const minuteStart = now - now % 60_000;
  const rows = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("id", "key", "count", "lastRequest") VALUES (${randomUUID()}, ${key}, 1, ${now})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."lastRequest" < ${minuteStart} THEN 1 ELSE "RateLimit"."count" + 1 END,
      "lastRequest" = GREATEST("RateLimit"."lastRequest", ${now})
    WHERE "RateLimit"."lastRequest" < ${minuteStart} OR "RateLimit"."count" < ${max}
    RETURNING "count"
  `;
  if (rows.length) return null;
  return NextResponse.json({ error: "Too many requests" }, {
    status: 429, headers: { "Retry-After": String(Math.ceil((minuteStart + 60_000 - now) / 1000)) },
  });
}

export function inviteRateLimit(req: NextRequest, operation: "check" | "redeem") {
  const ip = trustedIpHeader ? req.headers.get(trustedIpHeader)?.trim() : undefined;
  return rateLimit("invite-" + operation, ip && isIP(ip) ? ip : "unknown", operation === "check" ? 120 : 20);
}
