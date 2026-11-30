import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

/** Ghi đè toàn bộ các bước của một buổi — dùng cho thêm, bỏ, kéo thả và sửa ghi chú. */
export async function PUT(req: NextRequest) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { scope, week, dayIndex, key, steps } = await req.json();
  const day = await prisma.routineDay.findUnique({
    where: { userId_scope_week_dayIndex: { userId: user.id, scope, week, dayIndex } },
    include: { sections: true },
  });
  if (!day) return NextResponse.json({ error: "Không tìm thấy ngày" }, { status: 404 });

  const list = Array.isArray(steps) ? steps : [];
  const productIds = [...new Set(list.map((st: any) => String(st.p)).filter(Boolean))];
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

  let section = day.sections.find((s) => s.key === key);
  if (!section) {
    section = await prisma.section.create({ data: { dayId: day.id, key, order: day.sections.length } });
  }

  await prisma.$transaction([
    prisma.step.deleteMany({ where: { sectionId: section.id } }),
    prisma.step.createMany({
      data: list.map((st: any, i: number) => ({
        sectionId: section!.id,
        productId: String(st.p),
        note: typeof st.n === "string" ? st.n : "",
        order: i,
      })),
    }),
  ]);
  return NextResponse.json({ ok: true });
}
