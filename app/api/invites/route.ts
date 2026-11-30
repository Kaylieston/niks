import { NextRequest, NextResponse } from "next/server";
import { generateInviteCode, inviteExpiresAt, normalizeEmail } from "@/lib/invites";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  const invites = await prisma.invite.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { usedBy: { select: { id: true, name: true, email: true } } },
  });
  return NextResponse.json(invites);
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAdmin();
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  const rawEmail = typeof body?.email === "string" ? body.email.trim() : "";
  const email = rawEmail ? normalizeEmail(rawEmail) : null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Email không hợp lệ" }, { status: 400 });
  }
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 80) : "";
  const days = typeof body?.days === "number" && body.days >= 1 && body.days <= 30 ? Math.floor(body.days) : 7;

  const invite = await prisma.invite.create({
    data: {
      code: generateInviteCode(),
      email,
      note,
      createdById: user.id,
      expiresAt: inviteExpiresAt(new Date(), days),
    },
  });

  const origin = req.nextUrl.origin;
  return NextResponse.json(
    { ...invite, url: `${origin}/sign-up?code=${encodeURIComponent(invite.code)}` },
    { status: 201 }
  );
}
