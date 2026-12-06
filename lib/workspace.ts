import type { Prisma } from "@prisma/client";
import type { Scope } from "./defaults";
import { thisMonday } from "./dates";

export type StarterProduct = {
  key: string;
  scope: Scope;
  group: string;
  name: string;
  note: string;
  ingredients?: string;
};

/** Bộ sản phẩm mẫu gọn gàng cho người dùng mới được mời — có thể sửa hoặc thay bằng tủ đồ thật */
export const STARTER_PRODUCTS: StarterProduct[] = [
  { key: "sf1", scope: "face", group: "Tẩy trang", name: "Nước tẩy trang dịu nhẹ (mẫu)", note: "Mẫu — sửa tên theo món bạn đang dùng" },
  { key: "sf2", scope: "face", group: "Sữa rửa mặt", name: "Sữa rửa mặt dịu nhẹ (mẫu)", note: "Làm sạch sáng & tối" },
  { key: "sf3", scope: "face", group: "Toner", name: "Toner cấp ẩm / làm dịu (mẫu)", note: "Vỗ nhẹ sau khi rửa mặt", ingredients: "soothing,hydrating" },
  { key: "sf4", scope: "face", group: "Serum", name: "Serum phục hồi Centella / B5 (mẫu)", note: "Dùng hàng ngày", ingredients: "soothing,hydrating" },
  { key: "sf5", scope: "face", group: "Active (acid / retinoid)", name: "BHA 2% tẩy da chết hoá học (mẫu)", note: "1–2 tối mỗi tuần", ingredients: "bha" },
  { key: "sf6", scope: "face", group: "Kem dưỡng / Gel", name: "Kem dưỡng ẩm hàng ngày (mẫu)", note: "Khoá ẩm sáng & tối", ingredients: "hydrating" },
  { key: "sf7", scope: "face", group: "Chống nắng", name: "Kem chống nắng SPF 50 PA++++ (mẫu)", note: "Bắt buộc mỗi sáng", ingredients: "spf" },
  { key: "sh1", scope: "hair", group: "Dầu gội", name: "Dầu gội dịu nhẹ (mẫu)", note: "Gội cách ngày" },
  { key: "sh2", scope: "hair", group: "Dầu xả", name: "Dầu xả dưỡng mượt (mẫu)", note: "Thân & ngọn tóc" },
  { key: "sb1", scope: "body", group: "Kem dưỡng", name: "Kem dưỡng thể cấp ẩm (mẫu)", note: "Thoa sau khi tắm" },
];

type StarterStep = [string, string?];
export type StarterDay = {
  short: string;
  full: string;
  focus: string;
  sections: { key: string; steps: StarterStep[] }[];
};

const DAYS: [string, string][] = [
  ["T2", "Thứ Hai"],
  ["T3", "Thứ Ba"],
  ["T4", "Thứ Tư"],
  ["T5", "Thứ Năm"],
  ["T6", "Thứ Sáu"],
  ["T7", "Thứ Bảy"],
  ["CN", "Chủ Nhật"],
];

export function buildStarterRoutines(): Record<Scope, Record<"A" | "B", StarterDay[]>> {
  const faceWeek = (activeDayIndex: number): StarterDay[] =>
    DAYS.map(([short, full], i) => ({
      short,
      full,
      focus: i === activeDayIndex ? "Tẩy da chết nhẹ" : "Cơ bản & phục hồi",
      sections: [
        { key: "am", steps: [["sf2"], ["sf3"], ["sf4"], ["sf6"], ["sf7"]] },
        {
          key: "pm",
          steps:
            i === activeDayIndex
              ? [["sf1"], ["sf2"], ["sf5", "Tránh vùng mắt"], ["sf4"], ["sf6"]]
              : [["sf1"], ["sf2"], ["sf3"], ["sf4"], ["sf6"]],
        },
      ],
    }));

  const hairWeek = (): StarterDay[] =>
    DAYS.map(([short, full], i) => {
      const washDay = i === 0 || i === 2 || i === 4;
      return {
        short,
        full,
        focus: washDay ? "Ngày gội" : "Nghỉ gội",
        sections: [{ key: "day", steps: washDay ? [["sh1"], ["sh2"]] : [] }],
      };
    });

  const bodyWeek = (): StarterDay[] =>
    DAYS.map(([short, full]) => ({
      short,
      full,
      focus: "Cấp ẩm hàng ngày",
      sections: [
        { key: "am", steps: [["sb1"]] },
        { key: "pm", steps: [["sb1"]] },
      ],
    }));

  return {
    face: { A: faceWeek(2), B: faceWeek(5) },
    hair: { A: hairWeek(), B: hairWeek() },
    body: { A: bodyWeek(), B: bodyWeek() },
  };
}

/**
 * Khởi tạo không gian mẫu cho người dùng mới (sản phẩm mẫu + 42 ngày lịch 2 tuần + cycleStart).
 * Idempotent: nếu người dùng đã có RoutineDay (ví dụ Kaylie đã migrate), bỏ qua hoàn toàn.
 */
export async function ensureUserWorkspace(userId: string, db?: Prisma.TransactionClient): Promise<boolean> {
  const client = db ?? (await import("./prisma")).prisma;
  const existingDays = await client.routineDay.count({ where: { userId } });
  if (existingDays > 0) return false;

  const routines = buildStarterRoutines();

  const initialize = async (tx: Prisma.TransactionClient) => {
    // Serialize workspace creation with other initializers and product writes for this account.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId}, 0))`;
    if ((await tx.routineDay.count({ where: { userId } })) > 0) return;

    const idByKey: Record<string, string> = {};
    for (const [i, p] of STARTER_PRODUCTS.entries()) {
      const created = await tx.product.create({
        data: {
          userId,
          scope: p.scope,
          group: p.group,
          name: p.name,
          note: p.note,
          status: "active",
          order: i,
          ingredients: p.ingredients ?? "",
        },
      });
      idByKey[p.key] = created.id;
    }

    for (const scope of ["face", "hair", "body"] as Scope[]) {
      for (const week of ["A", "B"] as const) {
        const days = routines[scope][week];
        for (const [dayIndex, day] of days.entries()) {
          await tx.routineDay.create({
            data: {
              userId,
              scope,
              week,
              dayIndex,
              short: day.short,
              full: day.full,
              focus: day.focus,
              sections: {
                create: day.sections.map((sec, si) => ({
                  key: sec.key,
                  order: si,
                  steps: {
                    create: sec.steps.map(([key, note], idx) => ({
                      productId: idByKey[key],
                      note: note ?? "",
                      order: idx,
                    })),
                  },
                })),
              },
            },
          });
        }
      }
    }

    await tx.setting.upsert({
      where: { userId_key: { userId, key: "cycleStart" } },
      create: { userId, key: "cycleStart", value: thisMonday() },
      update: {},
    });
  };

  if (db) await initialize(db);
  else await (await import("./prisma")).prisma.$transaction(initialize);
  return true;
}
