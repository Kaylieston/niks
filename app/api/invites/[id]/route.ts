import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdmin(req);
  if (error) return error;

  const { id } = await params;
  const revoked = await prisma.invite.updateMany({
    where: { id, revokedAt: null, usedAt: null, usedById: null },
    data: { revokedAt: new Date() },
  });
  if (!revoked.count) {
    return NextResponse.json({ error: "Không tìm thấy lời mời chưa dùng" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
