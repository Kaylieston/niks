import { NextRequest, NextResponse } from "next/server";
import { mergeAdventMaps, sanitizeAdventOpened } from "@/lib/advent-logic";
import { apiError, isDateKey, readJson } from "@/lib/api-utils";
import { prisma } from "@/lib/prisma";
import { decodeSkinProfile } from "@/lib/profile";
import { requireUser } from "@/lib/session";

export async function PUT(req: NextRequest) {
  const { user, error } = await requireUser(req);
  if (error) return error;

  const body = await readJson<Record<string, unknown>>(req);
  if (!body) return NextResponse.json({ error: "JSON không hợp lệ" }, { status: 400 });

  if ("cycleStart" in body && !isDateKey(body.cycleStart)) {
    return NextResponse.json({ error: "Ngày không hợp lệ" }, { status: 400 });
  }
  if ("skinProfile" in body) {
    const profile = decodeSkinProfile(body.skinProfile);
    if (!profile) return NextResponse.json({ error: "Hồ sơ da không hợp lệ" }, { status: 400 });
    body.skinProfile = JSON.stringify(profile);
  }

  try {
    if (body.adventOpened !== undefined) {
      let incomingRaw: unknown = body.adventOpened;
      if (typeof incomingRaw === "string") {
        try { incomingRaw = JSON.parse(incomingRaw); } catch { incomingRaw = {}; }
      }
      const existingRow = await prisma.setting.findUnique({
        where: { userId_key: { userId: user.id, key: "adventOpened" } },
      });
      let existingMap = {};
      if (existingRow?.value) {
        try { existingMap = sanitizeAdventOpened(JSON.parse(existingRow.value)); } catch {}
      }
      const merged = mergeAdventMaps(existingMap, sanitizeAdventOpened(incomingRaw));
      await prisma.setting.upsert({
        where: { userId_key: { userId: user.id, key: "adventOpened" } },
        create: { userId: user.id, key: "adventOpened", value: JSON.stringify(merged) },
        update: { value: JSON.stringify(merged) },
      });
    }

    const entries = Object.entries(body).filter(([k]) =>
      ["cycleStart", "skinProfile"].includes(k)
    );
    for (const [key, value] of entries) {
      await prisma.setting.upsert({
        where: { userId_key: { userId: user.id, key } },
        create: { userId: user.id, key, value: String(value) },
        update: { value: String(value) },
      });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
