/**
 * Nạp file routine-backup.json (xuất từ bản HTML cũ) vào database cho một người dùng cụ thể.
 * Dùng: IMPORT_USER_EMAIL="kaylie@example.com" npx tsx scripts/import-legacy.ts ./routine-backup.json
 */
import { readFileSync } from "node:fs";
import { PrismaClient, type Scope } from "@prisma/client";
import { normalizeEmail } from "../lib/invites";

interface LegacyProduct {
  id: string;
  scope: Scope;
  group: string;
  name: string;
  note?: string;
  status?: "active" | "paused" | "empty" | "wish";
}

interface LegacyStep {
  p: string;
  n?: string;
}

interface LegacySection {
  key: string;
  steps: LegacyStep[];
}

interface LegacyDay {
  short: string;
  full: string;
  focus?: string;
  sections: LegacySection[];
}

interface LegacyJournalEntry {
  acne?: number;
  dark?: number;
  dry?: number;
  sting?: number;
  note?: string;
}

interface LegacyBackup {
  products: LegacyProduct[];
  routines: Record<Scope, Record<"A" | "B", LegacyDay[]>>;
  journal?: Record<string, LegacyJournalEntry>;
  checks?: Record<string, Record<string, unknown>>;
  settings?: Record<string, unknown>;
}

const prisma = new PrismaClient();
const file = process.argv[2];
if (!file) { console.error("Thiếu đường dẫn tới file JSON"); process.exit(1); }

async function main() {
  const rawEmail = process.env.IMPORT_USER_EMAIL;
  const user = rawEmail
    ? await prisma.user.findUnique({ where: { email: normalizeEmail(rawEmail) } })
    : await prisma.user.findFirst({ where: { role: "admin" }, orderBy: { createdAt: "asc" } });
  if (!user) {
    console.error("✖ Không tìm thấy tài khoản đích. Đặt IMPORT_USER_EMAIL hoặc tạo tài khoản admin trước.");
    process.exit(1);
  }
  const userId = user.id;
  const legacy = JSON.parse(readFileSync(file, "utf8")) as LegacyBackup;

  await prisma.$transaction([
    prisma.check.deleteMany({ where: { userId } }),
    prisma.step.deleteMany({ where: { section: { day: { userId } } } }),
    prisma.section.deleteMany({ where: { day: { userId } } }),
    prisma.routineDay.deleteMany({ where: { userId } }),
    prisma.product.deleteMany({ where: { userId } }),
    prisma.journalEntry.deleteMany({ where: { userId } }),
  ]);

  const idByLegacy: Record<string, string> = {};
  for (const [i, p] of legacy.products.entries()) {
    const created = await prisma.product.create({
      data: { userId, scope: p.scope, group: p.group, name: p.name, note: p.note ?? "", status: p.status ?? "active", order: i },
    });
    idByLegacy[p.id] = created.id;
  }

  for (const scope of ["face", "hair", "body"] as const) {
    for (const week of ["A", "B"] as const) {
      for (const [dayIndex, day] of legacy.routines[scope][week].entries()) {
        await prisma.routineDay.create({
          data: {
            userId, scope, week, dayIndex, short: day.short, full: day.full, focus: day.focus ?? "",
            sections: {
              create: day.sections.map((sec, si) => ({
                key: sec.key, order: si,
                steps: {
                  create: sec.steps
                    .filter((st) => idByLegacy[st.p])
                    .map((st, i) => ({ productId: idByLegacy[st.p], note: st.n ?? "", order: i })),
                },
              })),
            },
          },
        });
      }
    }
  }

  for (const [date, e] of Object.entries(legacy.journal ?? {})) {
    await prisma.journalEntry.create({
      data: { userId, date, acne: e.acne ?? 1, dark: e.dark ?? 1, dry: e.dry ?? 1, sting: e.sting ?? 1, note: e.note ?? "" },
    });
  }

  for (const [date, map] of Object.entries(legacy.checks ?? {})) {
    for (const key of Object.keys(map)) {
      const [scope, sectionKey, legacyPid] = key.split(":");
      const productId = idByLegacy[legacyPid];
      if (!productId) continue;
      await prisma.check.create({ data: { userId, date, scope: scope as Scope, sectionKey, productId } }).catch(() => null);
    }
  }

  for (const [key, value] of Object.entries(legacy.settings ?? {})) {
    await prisma.setting.upsert({
      where: { userId_key: { userId, key } },
      create: { userId, key, value: String(value) },
      update: { value: String(value) },
    });
  }

  console.log(`Nạp xong dữ liệu cũ cho ${user.email}.`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
