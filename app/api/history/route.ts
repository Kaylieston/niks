import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { isDateKey } from "@/lib/api-utils";
import { loadHistory, offsetDate, previousHistoryDate } from "@/lib/history";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { user, error } = await requireUser(req);
  if (error) return error;
  const params = req.nextUrl.searchParams;
  const today = params.get("today");
  if (isDateKey(today)) {
    // Today displays the current week, Advent season and up to 400 days of streak.
    const from = offsetDate(today, -41);
    const checksFrom = offsetDate(today, -400);
    const history = await loadHistory(user.id, from, offsetDate(today, 6), checksFrom);
    return NextResponse.json({ ...history, before: from, checksFrom });
  }
  const day = params.get("day");
  if (isDateKey(day)) return NextResponse.json(await loadHistory(user.id, day, day));
  const before = params.get("before");
  if (!isDateKey(before)) return NextResponse.json({ error: "Ngày không hợp lệ" }, { status: 400 });
  const through = await previousHistoryDate(user.id, before);
  if (!through) return NextResponse.json({ checks: {}, moods: {}, skin: {}, before: null });
  const from = offsetDate(through, -89);
  return NextResponse.json({ ...await loadHistory(user.id, from, through), before: from });
}
