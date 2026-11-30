import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export async function PATCH(req: NextRequest) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { scope, week, dayIndex, focus } = await req.json();
  const updated = await prisma.routineDay.updateMany({
    where: { userId: user.id, scope, week, dayIndex },
    data: { focus: typeof focus === "string" ? focus : "" },
  });
  if (updated.count === 0) return NextResponse.json({ error: "Không tìm thấy ngày" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
