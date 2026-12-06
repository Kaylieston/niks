import { NextRequest, NextResponse } from "next/server";
import { apiError, isDateKey, readJson } from "@/lib/api-utils";
import { prisma } from "@/lib/prisma";
import { MOOD_KEYS } from "@/lib/moods";
import { requireUser } from "@/lib/session";

export async function PUT(req: NextRequest) {
  const { user, error } = await requireUser(req);
  if (error) return error;

  const body = await readJson<{ date?: unknown; mood?: unknown; note?: unknown }>(req);
  if (!body || !isDateKey(body.date)) return NextResponse.json({ error: "Thiếu ngày" }, { status: 400 });
  if (typeof body.mood !== "string" || !MOOD_KEYS.includes(body.mood)) {
    return NextResponse.json({ error: "Cảm xúc không hợp lệ" }, { status: 400 });
  }

  if ("note" in body && (typeof body.note !== "string" || body.note.length > 1000)) {
    return NextResponse.json({ error: "Ghi chú không hợp lệ" }, { status: 400 });
  }
  const data = { mood: body.mood, note: typeof body.note === "string" ? body.note : "" };
  try {
    const entry = await prisma.moodEntry.upsert({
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
    await prisma.moodEntry.deleteMany({ where: { userId: user.id, date } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
