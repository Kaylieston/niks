import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { mergeAdventMaps, sanitizeAdventOpened } from "@/lib/advent-logic";

export async function PUT(req: NextRequest) {
  const body = await req.json();
  if (typeof body.skinProfile === "object" && body.skinProfile) body.skinProfile = JSON.stringify(body.skinProfile);

  if (body.adventOpened !== undefined) {
    let incomingRaw = body.adventOpened;
    if (typeof incomingRaw === "string") {
      try { incomingRaw = JSON.parse(incomingRaw); } catch { incomingRaw = {}; }
    }
    const existingRow = await prisma.setting.findUnique({ where: { key: "adventOpened" } });
    let existingMap = {};
    if (existingRow?.value) {
      try { existingMap = sanitizeAdventOpened(JSON.parse(existingRow.value)); } catch {}
    }
    const merged = mergeAdventMaps(existingMap, sanitizeAdventOpened(incomingRaw));
    await prisma.setting.upsert({
      where: { key: "adventOpened" },
      create: { key: "adventOpened", value: JSON.stringify(merged) },
      update: { value: JSON.stringify(merged) },
    });
  }

  const entries = Object.entries(body).filter(([k]) =>
    ["cycleStart", "skinProfile"].includes(k)
  );
  for (const [key, value] of entries) {
    await prisma.setting.upsert({
      where: { key }, create: { key, value: String(value) }, update: { value: String(value) },
    });
  }
  return NextResponse.json({ ok: true });
}
