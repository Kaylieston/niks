import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export async function POST(req: NextRequest) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { date, scope, sectionKey, productId, done } = await req.json();
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !scope || !sectionKey || !productId) {
    return NextResponse.json({ error: "Dữ liệu tick không hợp lệ" }, { status: 400 });
  }

  // Chống IDOR: sản phẩm phải thuộc chính người dùng đang đăng nhập
  const owned = await prisma.product.findFirst({ where: { id: productId, userId: user.id }, select: { id: true } });
  if (!owned) return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });

  if (done) {
    await prisma.check.upsert({
      where: { userId_date_scope_sectionKey_productId: { userId: user.id, date, scope, sectionKey, productId } },
      create: { userId: user.id, date, scope, sectionKey, productId },
      update: {},
    });
  } else {
    await prisma.check
      .delete({ where: { userId_date_scope_sectionKey_productId: { userId: user.id, date, scope, sectionKey, productId } } })
      .catch(() => null);
  }
  return NextResponse.json({ ok: true });
}
