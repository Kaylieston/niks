import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await params;
  const deleted = await prisma.invite.deleteMany({
    where: { id, usedById: null },
  });
  if (deleted.count === 0) {
    return NextResponse.json({ error: "Không tìm thấy lời mời chưa dùng" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
