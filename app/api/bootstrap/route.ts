import { NextRequest, NextResponse } from "next/server";
import { isDateKey } from "@/lib/api-utils";
import { completedStreak } from "@/lib/habits";
import { loadHistory, offsetDate } from "@/lib/history";
import { loadPrivateState } from "@/lib/private-state";
import { requireUser } from "@/lib/session";
import { loadState } from "@/lib/state";
import type { BootstrapResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { user, error } = await requireUser(req);
  if (error) return error;
  const today = req.nextUrl.searchParams.get("today");
  if (!isDateKey(today)) return NextResponse.json({ error: "Ngày không hợp lệ" }, { status: 400 });

  const checksFrom = offsetDate(today, -41);
  const [core, history] = await Promise.all([
    loadState(user),
    loadHistory(user.id, checksFrom, offsetDate(today, 6), offsetDate(today, -400)),
  ]);
  const streakCarry = completedStreak({ ...core, checks: history.checks }, offsetDate(checksFrom, -1));
  const checks = Object.fromEntries(Object.entries(history.checks).filter(([day]) => day >= checksFrom));
  const response: BootstrapResponse = {
    state: { ...core, ...loadPrivateState(user), checks, moods: history.moods, skin: history.skin },
    before: checksFrom,
    checksFrom,
    streakCarry,
  };
  return NextResponse.json(response, { headers: { "Cache-Control": "private, no-store" } });
}
