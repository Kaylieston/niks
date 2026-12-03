import { PrismaClient, type Scope as PrismaScope } from "@prisma/client";
import { auth } from "../lib/auth";
import { SEED_PRODUCTS, DEFAULT_ROUTINES, Scope } from "../lib/defaults";
import { thisMonday } from "../lib/dates";
import { internalSignupToken } from "../lib/invites";

const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.product.count();
  if (existing > 0) {
    console.log(`Đã có ${existing} sản phẩm trong DB — bỏ qua seed. Dùng \`npx prisma migrate reset\` nếu muốn tạo lại.`);
    return;
  }

  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const name = process.env.SEED_ADMIN_NAME || "Kaylie";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length < 12 || password.length > 128) {
    throw new Error("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (12–128 characters).");
  }


  let user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    const res = await auth.api.signUpEmail({
      body: { email, password, name },
      headers: new Headers({ "x-internal-signup": internalSignupToken() }),
    });
    user = await prisma.user.update({ where: { id: res.user.id }, data: { role: "admin" } });
    console.log("Created the seed administrator.");
  }

  // 1. Sản phẩm
  const idByKey: Record<string, string> = {};
  for (const [i, p] of SEED_PRODUCTS.entries()) {
    const created = await prisma.product.create({
      data: { userId: user.id, scope: p.scope as PrismaScope, group: p.group, name: p.name, note: p.note ?? "", status: "active", order: i },
    });
    idByKey[p.key] = created.id;
  }

  // 2. Lịch 2 tuần
  for (const scope of ["face", "hair", "body"] as Scope[]) {
    for (const week of ["A", "B"] as const) {
      const days = DEFAULT_ROUTINES[scope][week];
      for (const [dayIndex, day] of days.entries()) {
        await prisma.routineDay.create({
          data: {
            userId: user.id, scope: scope as PrismaScope, week, dayIndex, short: day.short, full: day.full, focus: day.focus,
            sections: {
              create: day.sections.map((sec, si) => ({
                key: sec.key, order: si,
                steps: {
                  create: sec.steps.map(([key, note], idx) => ({
                    productId: idByKey[key], note: note ?? "", order: idx,
                  })),
                },
              })),
            },
          },
        });
      }
    }
  }

  // 3. Cài đặt mặc định
  await prisma.setting.createMany({
    data: [{ userId: user.id, key: "cycleStart", value: thisMonday() }],
    skipDuplicates: true,
  });

  console.log("Seed xong: tài khoản admin, sản phẩm, lịch 2 tuần và cài đặt mặc định.");
}

main()
  .catch(() => { console.error("Seed failed. Check configuration and database access."); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
