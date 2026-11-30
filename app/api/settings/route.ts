import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export async function PUT(req: NextRequest) {
  const { user, error } = await requireUser();
  if (error) return error;

  const body = await req.json();
  if (typeof body.skinProfile === "object" && body.skinProfile) body.skinProfile = JSON.stringify(body.skinProfile);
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
}
