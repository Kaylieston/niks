import { NextRequest, NextResponse } from "next/server";
import { apiError, isDateKey, isScope, isSectionKey, readJson } from "@/lib/api-utils";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export async function POST(req: NextRequest) {
  const { user, error } = await requireUser(req);
  if (error) return error;

  const body = await readJson<{
    date?: unknown;
    scope?: unknown;
    sectionKey?: unknown;
    productId?: unknown;
    done?: unknown;
  }>(req);
  if (!body || !isDateKey(body.date) || !isScope(body.scope) || !isSectionKey(body.scope, body.sectionKey) || typeof body.productId !== "string" || !body.productId || body.productId.length > 128 || typeof body.done !== "boolean") {
    return NextResponse.json({ error: "Dữ liệu tick không hợp lệ" }, { status: 400 });
  }

  const { date, scope, sectionKey, productId, done } = body;
  try {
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
      await prisma.check.deleteMany({ where: { userId: user.id, date, scope, sectionKey, productId } });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
