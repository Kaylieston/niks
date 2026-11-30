import { prisma } from "./prisma";
import { dateKey, parseKey } from "./dates";
import { legacySkinKey } from "./skin";
import type { State as AppState } from "./types";

export function offsetDate(key: string, days: number) {
  const day = parseKey(key);
  day.setDate(day.getDate() + days);
  return dateKey(day);
}

export async function loadHistory(userId: string, from: string, through: string, checksFrom = from) {
  const [skinLogs, checks, moods] = await Promise.all([
    prisma.skinLog.findMany({ where: { userId, date: { gte: from, lte: through } }, orderBy: { date: "asc" }, select: { date: true, tags: true, note: true } }),
    prisma.check.findMany({ where: { userId, date: { gte: checksFrom, lte: through } }, select: { date: true, scope: true, sectionKey: true, productId: true } }),
    prisma.moodEntry.findMany({ where: { userId, date: { gte: from, lte: through } }, orderBy: { date: "asc" }, select: { date: true, mood: true, skin: true, note: true } }),
  ]);
  const checkMap: AppState["checks"] = {};
  for (const c of checks) {
    (checkMap[c.date] ||= {})[`${c.scope}:${c.sectionKey}:${c.productId}`] = true;
  }

  const moodMap: AppState["moods"] = {};
  // Tình trạng da: bản ghi mới ở SkinLog; ngày chưa có thì lấy nhãn da cũ đã chọn cùng cảm xúc
  const skinMap: AppState["skin"] = {};
  for (const m of moods) {
    moodMap[m.date] = { mood: m.mood, note: m.note };
    const tags = (m.skin ? m.skin.split(",") : []).map(legacySkinKey).filter(Boolean) as string[];
    if (tags.length) skinMap[m.date] = { tags, note: "" };
  }
  for (const s of skinLogs) skinMap[s.date] = { tags: s.tags ? s.tags.split(",") : [], note: s.note };

  return { checks: checkMap, moods: moodMap, skin: skinMap };
}

// Each table has an index beginning with userId and date. Seek past empty years.
export async function previousHistoryDate(userId: string, before: string) {
  const query = { where: { userId, date: { lt: before } }, orderBy: { date: "desc" as const }, select: { date: true } };
  const latest = await Promise.all([
    prisma.check.findFirst(query), prisma.skinLog.findFirst(query), prisma.moodEntry.findFirst(query),
  ]);
  return latest.flatMap((row) => row ? [row.date] : []).sort().pop();
}
