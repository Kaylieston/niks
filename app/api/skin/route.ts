import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SKIN_KEYS } from "@/lib/skin";
import { requireUser } from "@/lib/session";

export async function PUT(req: NextRequest) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { date, tags, note } = await req.json();
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: "Thiếu ngày" }, { status: 400 });
  const clean = Array.isArray(tags) ? tags.map(String).filter((t) => SKIN_KEYS.includes(t)) : [];
  const data = { tags: clean.join(","), note: typeof note === "string" ? note.slice(0, 500) : "" };
  const entry = await prisma.skinLog.upsert({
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
  await prisma.skinLog.delete({ where: { userId_date: { userId: user.id, date } } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
