import { NextRequest, NextResponse } from "next/server";
import { apiError, isScope, isWeek, readJson } from "@/lib/api-utils";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

/** Chép toàn bộ lịch của một tuần sang tuần còn lại trong cùng scope (trong 1 transaction). */
export async function POST(req: NextRequest) {
  const { user, error } = await requireUser(req);
  if (error) return error;

  const body = await readJson<{ scope?: unknown; from?: unknown; to?: unknown }>(req);
  if (!body || !isScope(body.scope) || !isWeek(body.from) || !isWeek(body.to) || body.from === body.to) {
    return NextResponse.json({ error: "Tuần nguồn/đích không hợp lệ" }, { status: 400 });
  }

  const { scope, from, to } = body;
  try {
    const source = await prisma.routineDay.findMany({
      where: { userId: user.id, scope, week: from },
      include: { sections: { include: { steps: { orderBy: { order: "asc" } } }, orderBy: { order: "asc" } } },
    });

    await prisma.$transaction(async (tx) => {
      for (const day of source) {
        const target = await tx.routineDay.findUnique({
          where: { userId_scope_week_dayIndex: { userId: user.id, scope, week: to, dayIndex: day.dayIndex } },
        });
        if (!target) continue;
        await tx.routineDay.update({ where: { id: target.id }, data: { focus: day.focus } });
        await tx.section.deleteMany({ where: { dayId: target.id } });
        for (const [si, sec] of day.sections.entries()) {
          await tx.section.create({
            data: {
              dayId: target.id,
              key: sec.key,
              order: si,
              steps: { create: sec.steps.map((st, i) => ({ productId: st.productId, note: st.note, order: i })) },
            },
          });
        }
      }
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
