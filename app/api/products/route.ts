import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

const SCOPES = new Set(["face", "hair", "body"]);
const STATUSES = new Set(["active", "paused", "empty", "wish"]);

export async function POST(req: NextRequest) {
  const { user, error } = await requireUser();
  if (error) return error;

  const body = await req.json().catch(() => null);
  if (!body?.name || !SCOPES.has(body?.scope) || !body?.group) {
    return NextResponse.json({ error: "Thiếu name, scope hoặc group hợp lệ" }, { status: 400 });
  }
  const status = STATUSES.has(body.status) ? body.status : "active";
  const count = await prisma.product.count({ where: { userId: user.id, scope: body.scope } });
  const product = await prisma.product.create({
    data: {
      userId: user.id,
      scope: body.scope,
      group: String(body.group),
      name: String(body.name).trim(),
      note: typeof body.note === "string" ? body.note : "",
      status,
      order: count,
      openedAt: typeof body.openedAt === "string" ? body.openedAt : "",
      paoMonths: Math.max(0, +body.paoMonths || 0),
      ingredients: typeof body.ingredients === "string" ? body.ingredients : "",
    },
  });
  return NextResponse.json(product, { status: 201 });
}
