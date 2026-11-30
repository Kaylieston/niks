import { prisma } from "./prisma";
import { thisMonday } from "./dates";
import type { ProductStatus, Scope } from "./defaults";
import { sanitizeAdventOpened, type AdventOpenedMap } from "./advent-logic";
import { decodeSkinProfile, type SkinProfile } from "./profile";
import type { AppUser, Day, Product } from "./types";
import { ensureUserWorkspace } from "./workspace";

export type AppState = {
  user: AppUser;
  settings: { cycleStart: string; skinProfile: SkinProfile | null; adventOpened: AdventOpenedMap };
  products: Product[];
  routines: Record<Scope, Record<"A" | "B", Day[]>>;
  checks: Record<string, Record<string, boolean>>;
  moods: Record<string, { mood: string; note: string }>;
  skin: Record<string, { tags: string[]; note: string }>;
};

export async function loadState(user: AppUser): Promise<Omit<AppState, "checks" | "moods" | "skin">> {
  const userId = user.id;
  await ensureUserWorkspace(userId);

  const [settingRows, products, days] = await Promise.all([
    prisma.setting.findMany({ where: { userId }, select: { key: true, value: true } }),
    prisma.product.findMany({
      where: { userId },
      orderBy: [{ scope: "asc" }, { order: "asc" }],
      select: {
        id: true,
        scope: true,
        group: true,
        name: true,
        note: true,
        status: true,
        openedAt: true,
        paoMonths: true,
        ingredients: true,
      },
    }),
    prisma.routineDay.findMany({
      where: { userId },
      orderBy: [{ scope: "asc" }, { week: "asc" }, { dayIndex: "asc" }],
      select: {
        scope: true,
        week: true,
        dayIndex: true,
        short: true,
        full: true,
        focus: true,
        sections: {
          orderBy: { order: "asc" },
          select: {
            key: true,
            steps: { orderBy: { order: "asc" }, select: { productId: true, note: true } },
          },
        },
      },
    }),
  ]);

  const settings: AppState["settings"] = { cycleStart: thisMonday(), skinProfile: null, adventOpened: {} };
  for (const row of settingRows) {
    if (row.key === "cycleStart") settings.cycleStart = row.value;
    if (row.key === "skinProfile") settings.skinProfile = decodeSkinProfile(row.value);
    if (row.key === "adventOpened") { try { settings.adventOpened = sanitizeAdventOpened(JSON.parse(row.value)); } catch {} }
  }

  const routines: Record<Scope, Record<"A" | "B", Day[]>> = {
    face: { A: [], B: [] },
    hair: { A: [], B: [] },
    body: { A: [], B: [] },
  };
  for (const d of days) {
    const scope = d.scope as Scope;
    const week = (d.week === "B" ? "B" : "A") as "A" | "B";
    routines[scope][week][d.dayIndex] = {
      short: d.short,
      full: d.full,
      focus: d.focus,
      sections: d.sections.map((s) => ({
        key: s.key,
        steps: s.steps.map((st) => ({ p: st.productId, n: st.note })),
      })),
    };
  }

  return {
    user,
    settings,
    products: products.map((p) => ({
      id: p.id,
      scope: p.scope as Scope,
      group: p.group,
      name: p.name,
      note: p.note,
      status: p.status as ProductStatus,
      openedAt: p.openedAt,
      paoMonths: p.paoMonths,
      ingredients: p.ingredients,
    })),
    routines,
  };
}

export async function getSetting(userId: string, key: string, fallback: string) {
  const row = await prisma.setting.findUnique({ where: { userId_key: { userId, key } }, select: { value: true } });
  return row?.value ?? fallback;
}
