import { NextRequest, NextResponse } from "next/server";
import { apiError, isProductStatus, isScope, readJson, validProductFields } from "@/lib/api-utils";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export async function POST(req: NextRequest) {
  const { user, error } = await requireUser(req);
  if (error) return error;

  const body = await readJson<Record<string, unknown>>(req);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const group = typeof body?.group === "string" ? body.group.trim() : "";
  if (!body || !validProductFields(body) || !name || !isScope(body.scope) || !group) {
    return NextResponse.json({ error: "Thiếu name, scope hoặc group hợp lệ" }, { status: 400 });
  }

  const scope = body.scope;
  const status = isProductStatus(body.status) ? body.status : "active";
  try {
    const product = await prisma.$transaction(async (tx) => {
      // Serialize creates for this account before checking the quota.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${user.id}, 0))`;
      if (await tx.product.count({ where: { userId: user.id } }) >= 1000) return null;
      const count = await tx.product.count({ where: { userId: user.id, scope } });
      return tx.product.create({
        data: {
          userId: user.id,
          scope,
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
    });
    if (!product) return NextResponse.json({ error: "Product limit reached" }, { status: 422 });
    return NextResponse.json(product, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
