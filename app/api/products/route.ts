import { NextRequest, NextResponse } from "next/server";
import { apiError, isProductStatus, isScope, readJson } from "@/lib/api-utils";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export async function POST(req: NextRequest) {
  const { user, error } = await requireUser();
  if (error) return error;

  const body = await readJson<Record<string, unknown>>(req);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const group = typeof body?.group === "string" ? body.group.trim() : "";
  if (!body || !name || !isScope(body.scope) || !group) {
    return NextResponse.json({ error: "Thiếu name, scope hoặc group hợp lệ" }, { status: 400 });
  }

  const status = isProductStatus(body.status) ? body.status : "active";
  try {
    const count = await prisma.product.count({ where: { userId: user.id, scope: body.scope } });
    const product = await prisma.product.create({
      data: {
        userId: user.id,
        scope: body.scope,
        group,
        name,
        note: typeof body.note === "string" ? body.note : "",
        status,
        order: count,
        openedAt: typeof body.openedAt === "string" ? body.openedAt : "",
        paoMonths: Math.max(0, Number(body.paoMonths) || 0),
        ingredients: typeof body.ingredients === "string" ? body.ingredients : "",
      },
    });
    return NextResponse.json(product, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
