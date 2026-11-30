import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

const SCOPES = new Set(["face", "hair", "body"]);
const STATUSES = new Set(["active", "paused", "empty", "wish"]);

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const existing = await prisma.product.findFirst({ where: { id, userId: user.id } });
  if (!existing) return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const data: any = {};
  if ("scope" in body && SCOPES.has(body.scope)) data.scope = body.scope;
  if ("status" in body && STATUSES.has(body.status)) data.status = body.status;
  for (const k of ["group", "name", "note", "openedAt", "ingredients"]) {
    if (k in body && typeof body[k] === "string") data[k] = body[k];
  }
  if ("paoMonths" in body) data.paoMonths = Math.max(0, +body.paoMonths || 0);

  const product = await prisma.product.update({ where: { id: existing.id }, data });
  return NextResponse.json(product);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  // Step và Check có onDelete: Cascade nên các bước trong lịch tự được gỡ theo
  const deleted = await prisma.product.deleteMany({ where: { id, userId: user.id } });
  if (deleted.count === 0) return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
