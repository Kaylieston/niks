import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { MOOD_KEYS } from "@/lib/moods";
import { requireUser } from "@/lib/session";

export async function PUT(req: NextRequest) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { date, mood, note } = await req.json();
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: "Thiếu ngày" }, { status: 400 });
  if (!MOOD_KEYS.includes(mood)) return NextResponse.json({ error: "Cảm xúc không hợp lệ" }, { status: 400 });
  const data = { mood, note: typeof note === "string" ? note : "" };
  const entry = await prisma.moodEntry.upsert({
    where: { userId_date: { userId: user.id, date } },
    create: { userId: user.id, date, ...data },
    update: data,
  });
  return NextResponse.json(entry);
}

export async function DELETE(req: NextRequest) {
  const { user, error } = await requireUser();
  if (error) return error;

  const date = req.nextUrl.searchParams.get("date");
  if (!date) return NextResponse.json({ error: "Thiếu ngày" }, { status: 400 });
  await prisma.moodEntry.delete({ where: { userId_date: { userId: user.id, date } } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
