import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/session";

export async function GET(req: NextRequest) {
  const { error } = await requireUser(req);
  return error ?? NextResponse.json({ ok: true });
}
