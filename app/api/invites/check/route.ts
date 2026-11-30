import { NextRequest, NextResponse } from "next/server";
import { validateInvite } from "@/lib/invites";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const code = (req.nextUrl.searchParams.get("code") ?? "").trim();
  if (!code) return NextResponse.json({ valid: false, reason: "not_found" });

  const invite = await prisma.invite.findUnique({ where: { code } });
  const check = validateInvite(invite);
  if (!check.ok) {
    return NextResponse.json({ valid: false, reason: check.reason });
  }
  return NextResponse.json({
    valid: true,
    emailLocked: Boolean(invite!.email),
    email: invite!.email ?? null,
    expiresAt: invite!.expiresAt,
  });
}
