import { NextRequest, NextResponse } from "next/server";
import { apiError, isDateKey, readJson } from "@/lib/api-utils";
import { prisma } from "@/lib/prisma";
import { SKIN_KEYS } from "@/lib/skin";
import { requireUser } from "@/lib/session";

export async function PUT(req: NextRequest) {
  const { user, error } = await requireUser();
  if (error) return error;

  const body = await readJson<{ date?: unknown; tags?: unknown; note?: unknown }>(req);
  if (!body || !isDateKey(body.date)) return NextResponse.json({ error: "Thiếu ngày" }, { status: 400 });
  const clean = Array.isArray(body.tags) ? body.tags.map(String).filter((t) => SKIN_KEYS.includes(t)) : [];
  const data = { tags: clean.join(","), note: typeof body.note === "string" ? body.note.slice(0, 500) : "" };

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
  const { user, error } = await requireUser();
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
