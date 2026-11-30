/**
 * Tạo liên kết mời dùng một lần từ dòng lệnh (hiệu lực 7 ngày).
 * Dùng: npx tsx scripts/create-invite.ts [email-tuỳ-chọn] [ghi-chú-tuỳ-chọn]
 */
import { PrismaClient } from "@prisma/client";
import { generateInviteCode, inviteExpiresAt, normalizeEmail } from "../lib/invites";

const prisma = new PrismaClient();

async function main() {
  const admin = await prisma.user.findFirst({ where: { role: "admin" }, orderBy: { createdAt: "asc" } });
  if (!admin) {
    console.error("✖ Chưa có tài khoản admin nào trong DB.");
    process.exit(1);
  }

  const rawEmail = process.argv[2]?.trim();
  const email = rawEmail ? normalizeEmail(rawEmail) : null;
  const note = (process.argv[3] ?? "").trim().slice(0, 80);

  const invite = await prisma.invite.create({
    data: {
      code: generateInviteCode(),
      email,
      note,
      createdById: admin.id,
      expiresAt: inviteExpiresAt(),
    },
  });

  const base = (process.env.BETTER_AUTH_URL || "https://niks-eight.vercel.app").replace(/\/$/, "");
  console.log(`✓ Mã mời (hết hạn ${invite.expiresAt.toISOString()}):`);
  console.log(`${base}/sign-up?code=${encodeURIComponent(invite.code)}`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
