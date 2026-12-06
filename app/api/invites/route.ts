import { NextRequest, NextResponse } from "next/server";
import { apiError, readJson } from "@/lib/api-utils";
import { normalizeEmail } from "@/lib/invites";
import { InviteDeliveryError, issueInvite } from "@/lib/issue-invite";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { applicationOrigin } from "@/lib/request-security";
import { requireAdmin } from "@/lib/session";

export async function GET(req: NextRequest) {
  const { error } = await requireAdmin(req);
  if (error) return error;

  const invites = await prisma.invite.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true, email: true, note: true, usedAt: true, expiresAt: true, revokedAt: true,
      usedBy: { select: { id: true, name: true, email: true } },
    },
  });
  return NextResponse.json(invites);
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAdmin(req);
  if (error) return error;

  const body = await readJson(req);
  if (!body) return NextResponse.json({ error: "JSON không hợp lệ" }, { status: 400 });
  const rawEmail = typeof body.email === "string" ? body.email.trim() : "";
  const email = rawEmail ? normalizeEmail(rawEmail) : null;
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return NextResponse.json({ error: "Email không hợp lệ" }, { status: 400 });
  }
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 80) : "";
  const days = typeof body.days === "number" && body.days >= 1 && body.days <= 30 ? Math.floor(body.days) : 7;
  const origin = applicationOrigin(req.nextUrl.origin);
  if (!origin) return NextResponse.json({ error: "Invite origin unavailable" }, { status: 503 });
  try {
    const limited = await rateLimit("invite-create", user.id, 10);
    if (limited) return limited;
    const invite = await issueInvite({ createdById: user.id, email, note, days, origin });
    return NextResponse.json(invite, { status: 201 });
  } catch (err) {
    if (err instanceof InviteDeliveryError) {
      return NextResponse.json({ error: "Could not deliver invite verification" }, { status: 503 });
    }
    return apiError(err);
  }
}
