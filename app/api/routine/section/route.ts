import { NextRequest, NextResponse } from "next/server";
import { apiError, isDayIndex, isRoutineSteps, isScope, isSectionKey, isWeek, readJson } from "@/lib/api-utils";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

/** Ghi đè toàn bộ các bước của một buổi — dùng cho thêm, bỏ, kéo thả và sửa ghi chú. */
export async function PUT(req: NextRequest) {
  const { user, error } = await requireUser(req);
  if (error) return error;

  const body = await readJson<{
    scope?: unknown;
    week?: unknown;
    dayIndex?: unknown;
    key?: unknown;
    steps?: unknown;
  }>(req);
  if (!body || !isScope(body.scope) || !isWeek(body.week) || !isDayIndex(body.dayIndex) || !isSectionKey(body.scope, body.key) || !isRoutineSteps(body.steps)) {
    return NextResponse.json({ error: "Dữ liệu buổi không hợp lệ" }, { status: 400 });
  }

  const list = body.steps;
  try {
    const day = await prisma.routineDay.findUnique({
      where: { userId_scope_week_dayIndex: { userId: user.id, scope: body.scope, week: body.week, dayIndex: body.dayIndex } },
      include: { sections: true },
    });
    if (!day) return NextResponse.json({ error: "Không tìm thấy ngày" }, { status: 404 });

    const productIds = [...new Set(list.map((step) => step.p))];
    if (productIds.length > 0) {
      // Chống IDOR: mọi productId trong lịch phải thuộc người dùng hiện tại
      const owned = await prisma.product.findMany({
        where: { userId: user.id, id: { in: productIds } },
        select: { id: true },
      });
      if (owned.length !== productIds.length) {
        return NextResponse.json({ error: "Có sản phẩm không thuộc tủ đồ của bạn" }, { status: 403 });
      }
    }

    const steps = list.map((step, order) => ({ productId: step.p, note: step.n ?? "", order }));
    await prisma.section.upsert({
      where: { dayId_key: { dayId: day.id, key: body.key } },
      create: { dayId: day.id, key: body.key, order: day.sections.length, steps: { create: steps } },
      update: { steps: { deleteMany: {}, create: steps } },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
