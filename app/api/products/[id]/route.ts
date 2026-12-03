import { NextRequest, NextResponse } from "next/server";
import { apiError, isProductStatus, isScope, readJson, validProductFields } from "@/lib/api-utils";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser(req);
  if (error) return error;

  const body = await readJson<Record<string, unknown>>(req);
  if (!body || !validProductFields(body)) return NextResponse.json({ error: "JSON không hợp lệ" }, { status: 400 });

  const { id } = await params;
  try {
    const existing = await prisma.product.findFirst({ where: { id, userId: user.id }, select: { id: true } });
    if (!existing) return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });

    const data: Record<string, unknown> = {};
    if ("scope" in body && isScope(body.scope)) data.scope = body.scope;
    if ("status" in body && isProductStatus(body.status)) data.status = body.status;
    for (const k of ["group", "name", "note", "openedAt", "ingredients"] as const) {
      if (k in body && typeof body[k] === "string") data[k] = body[k];
    }
    if ("paoMonths" in body) data.paoMonths = Math.max(0, Number(body.paoMonths) || 0);

    const product = await prisma.product.update({ where: { id: existing.id }, data });
    return NextResponse.json(product);
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser(req);
  if (error) return error;

  const { id } = await params;
  try {
    const deleted = await prisma.product.deleteMany({ where: { id, userId: user.id } });
    if (deleted.count === 0) return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
