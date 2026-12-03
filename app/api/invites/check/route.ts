import { NextRequest, NextResponse } from "next/server";
import { apiError, readJson } from "@/lib/api-utils";
import { digestInviteToken, isInviteToken, validateInvite } from "@/lib/invites";
import { prisma } from "@/lib/prisma";
import { inviteRateLimit } from "@/lib/rate-limit";
import { guardMutation } from "@/lib/request-security";

export async function POST(req: NextRequest) {
  const denied = guardMutation(req);
  if (denied) return denied;
  const body = await readJson(req);
  if (!isInviteToken(body?.code)) return NextResponse.json({ valid: false, reason: "not_found" });

  try {
    const limited = await inviteRateLimit(req, "check");
    if (limited) return limited;
    const invite = await prisma.invite.findUnique({ where: { codeDigest: digestInviteToken(body.code) } });
    const check = validateInvite(invite);
    if (!check.ok) return NextResponse.json({ valid: false, reason: check.reason });
    return NextResponse.json({ valid: true, emailLocked: Boolean(invite?.email) });
  } catch (err) {
    return apiError(err);
  }
}
