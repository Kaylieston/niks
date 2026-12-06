import { NextRequest, NextResponse } from "next/server";
import { apiError, isDayIndex, isScope, isWeek, readJson } from "@/lib/api-utils";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export async function PATCH(req: NextRequest) {
  const { user, error } = await requireUser(req);
  if (error) return error;

  const body = await readJson<{ scope?: unknown; week?: unknown; dayIndex?: unknown; focus?: unknown }>(req);
  if (!body || !isScope(body.scope) || !isWeek(body.week) || !isDayIndex(body.dayIndex) ||
      ("focus" in body && (typeof body.focus !== "string" || body.focus.length > 200))) {
    return NextResponse.json({ error: "Dữ liệu ngày không hợp lệ" }, { status: 400 });
  }

  try {
    const updated = await prisma.routineDay.updateMany({
      where: { userId: user.id, scope: body.scope, week: body.week, dayIndex: body.dayIndex },
      data: { focus: typeof body.focus === "string" ? body.focus : "" },
    });
    if (updated.count === 0) return NextResponse.json({ error: "Không tìm thấy ngày" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
