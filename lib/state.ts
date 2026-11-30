import { prisma } from "./prisma";
import { thisMonday } from "./dates";
import type { Scope } from "./defaults";
import { legacySkinKey } from "./skin";
import { sanitizeAdventOpened, type AdventOpenedMap } from "./advent-logic";
import type { AppUser } from "./types";
import { ensureUserWorkspace } from "./workspace";

export type AppState = {
  user: AppUser;
  settings: { cycleStart: string; skinProfile: any | null; adventOpened: AdventOpenedMap };
  products: { id: string; scope: Scope; group: string; name: string; note: string; status: string; openedAt: string; paoMonths: number; ingredients: string }[];
  routines: Record<Scope, Record<"A" | "B", any[]>>;
  checks: Record<string, Record<string, boolean>>;
  moods: Record<string, { mood: string; note: string }>;
  skin: Record<string, { tags: string[]; note: string }>;
};

export async function loadState(user: AppUser): Promise<AppState> {
  const userId = user.id;
  await ensureUserWorkspace(userId);

  const [settingRows, products, days, skinLogs, checks, moods] = await Promise.all([
    prisma.setting.findMany({ where: { userId } }),
    prisma.product.findMany({ where: { userId }, orderBy: [{ scope: "asc" }, { order: "asc" }] }),
    prisma.routineDay.findMany({
      where: { userId },
      orderBy: [{ scope: "asc" }, { week: "asc" }, { dayIndex: "asc" }],
      include: { sections: { orderBy: { order: "asc" }, include: { steps: { orderBy: { order: "asc" } } } } },
    }),
    prisma.skinLog.findMany({ where: { userId }, orderBy: { date: "asc" } }),
    prisma.check.findMany({ where: { userId } }),
    prisma.moodEntry.findMany({ where: { userId }, orderBy: { date: "asc" } }),
  ]);

  const settings: any = { cycleStart: thisMonday(), skinProfile: null, adventOpened: {} as AdventOpenedMap };
  for (const row of settingRows) {
    if (row.key === "cycleStart") settings.cycleStart = row.value;
    if (row.key === "skinProfile") { try { settings.skinProfile = JSON.parse(row.value); } catch {} }
    if (row.key === "adventOpened") { try { settings.adventOpened = sanitizeAdventOpened(JSON.parse(row.value)); } catch {} }
  }

  const routines: any = { face: { A: [], B: [] }, hair: { A: [], B: [] }, body: { A: [], B: [] } };
  for (const d of days) {
    routines[d.scope][d.week][d.dayIndex] = {
      short: d.short, full: d.full, focus: d.focus,
      sections: d.sections.map((s) => ({
        key: s.key,
        steps: s.steps.map((st) => ({ p: st.productId, n: st.note })),
      })),
    };
  }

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

  return {
    user,
    settings,
    products: products.map((p) => ({
      id: p.id, scope: p.scope as Scope, group: p.group, name: p.name, note: p.note, status: p.status,
      openedAt: p.openedAt, paoMonths: p.paoMonths, ingredients: p.ingredients,
    })),
    routines,
    checks: checkMap,
    moods: moodMap,
    skin: skinMap,
  };
}

export async function getSetting(userId: string, key: string, fallback: string) {
  const row = await prisma.setting.findUnique({ where: { userId_key: { userId, key } } });
  return row?.value ?? fallback;
}
