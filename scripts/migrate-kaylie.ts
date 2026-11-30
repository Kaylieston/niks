/**
 * Phase 2 (Backfill): Tạo tài khoản admin cho Kaylie (hoặc dùng tài khoản đã tồn tại theo email)
 * và chuyển toàn bộ dữ liệu hiện có (userId IS NULL) sang tài khoản của Kaylie trong 1 transaction.
 *
 * Chạy SAU `01_expand.sql` và TRƯỚC `02_contract.sql`:
 *   KAYLIE_EMAIL="kaylie@example.com" KAYLIE_PASSWORD="mat-khau-manh" npx tsx scripts/migrate-kaylie.ts
 */
import { PrismaClient } from "@prisma/client";
import { auth } from "../lib/auth";
import { internalSignupToken, normalizeEmail } from "../lib/invites";

const prisma = new PrismaClient();

const TABLES = [
  "Product",
  "RoutineDay",
  "Check",
  "JournalEntry",
  "MoodEntry",
  "SkinLog",
  "Setting",
  "PushSubscription",
] as const;

async function main() {
  const rawEmail = process.env.KAYLIE_EMAIL;
  const password = process.env.KAYLIE_PASSWORD;
  const name = (process.env.KAYLIE_NAME || "Kaylie").trim();

  if (!rawEmail) {
    console.error("✖ Thiếu KAYLIE_EMAIL.");
    process.exit(1);
  }
  const email = normalizeEmail(rawEmail);

  let user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    if (!password || password.length < 8) {
      console.error("✖ Thiếu KAYLIE_PASSWORD (tối thiểu 8 ký tự) để tạo tài khoản Kaylie.");
      process.exit(1);
    }
    const created = await auth.api.signUpEmail({
      body: { email, password, name },
      headers: new Headers({ "x-internal-signup": internalSignupToken() }),
    });
    user = await prisma.user.update({
      where: { id: created.user.id },
      data: { role: "admin" },
    });
    console.log(`✓ Đã tạo tài khoản admin cho ${user.name} (${user.email}, id=${user.id}).`);
  } else {
    if (user.role !== "admin") {
      user = await prisma.user.update({ where: { id: user.id }, data: { role: "admin" } });
    }
    console.log(`✓ Dùng tài khoản admin sẵn có: ${user.name} (${user.email}, id=${user.id}).`);
  }

  const userId = user.id;

  const summary = await prisma.$transaction(
    async (tx) => {
      const out: { table: string; updated: number; remainingNull: number }[] = [];
      for (const table of TABLES) {
        const updated = await tx.$executeRawUnsafe(
          `UPDATE "${table}" SET "userId" = $1 WHERE "userId" IS NULL`,
          userId
        );
        const [{ count }] = await tx.$queryRawUnsafe<{ count: bigint }[]>(
          `SELECT COUNT(*)::bigint AS count FROM "${table}" WHERE "userId" IS NULL`
        );
        const remainingNull = Number(count);
        if (remainingNull > 0) {
          throw new Error(`Bảng ${table} vẫn còn ${remainingNull} dòng userId IS NULL — huỷ transaction!`);
        }
        out.push({ table, updated: Number(updated), remainingNull });
      }
      return out;
    },
    { maxWait: 10_000, timeout: 60_000 }
  );

  console.table(summary);
  console.log("✓ Backfill hoàn tất với 0 dòng bị sót. Bước tiếp theo: chạy prisma/migrations-manual/02_contract.sql.");
}

main()
  .catch((e) => {
    console.error("✖ Migration thất bại:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
