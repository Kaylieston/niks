import { NextRequest, NextResponse } from "next/server";
import { apiError, isDateKey, readJson } from "@/lib/api-utils";
import { prisma } from "@/lib/prisma";
import { SKIN_KEYS } from "@/lib/skin";
import { requireUser } from "@/lib/session";

export async function PUT(req: NextRequest) {
  const { user, error } = await requireUser(req);
  if (error) return error;

  const body = await readJson<{ date?: unknown; tags?: unknown; note?: unknown }>(req);
  if (!body || !isDateKey(body.date)) return NextResponse.json({ error: "Thiếu ngày" }, { status: 400 });
  if (("tags" in body && (!Array.isArray(body.tags) || body.tags.length > SKIN_KEYS.length ||
      !body.tags.every((tag) => typeof tag === "string" && SKIN_KEYS.includes(tag)))) ||
      ("note" in body && (typeof body.note !== "string" || body.note.length > 500))) {
    return NextResponse.json({ error: "Tình trạng da không hợp lệ" }, { status: 400 });
  }
  const tags = Array.isArray(body.tags) ? [...new Set(body.tags)].join(",") : "";
  const data = { tags, note: typeof body.note === "string" ? body.note : "" };

  try {
    const entry = await prisma.skinLog.upsert({
      where: { userId_date: { userId: user.id, date: body.date } },
      create: { userId: user.id, date: body.date, ...data },
      update: data,
    });
    return NextResponse.json(entry);
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  const { user, error } = await requireUser(req);
  if (error) return error;

  const date = req.nextUrl.searchParams.get("date");
  if (!isDateKey(date)) return NextResponse.json({ error: "Thiếu ngày" }, { status: 400 });
  try {
    await prisma.skinLog.deleteMany({ where: { userId: user.id, date } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
