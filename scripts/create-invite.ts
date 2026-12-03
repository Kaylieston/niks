/**
 * Create an invite from a private terminal.
 * Usage: npx tsx scripts/create-invite.ts [email] [note]
 */
import { issueInvite } from "../lib/issue-invite";
import { normalizeEmail } from "../lib/invites";
import { prisma } from "../lib/prisma";
import { applicationOrigin } from "../lib/request-security";

async function main() {
  const origin = applicationOrigin();
  if (!origin) throw new Error("Set BETTER_AUTH_URL before creating an invite.");
  const admin = await prisma.user.findFirst({ where: { role: "admin" }, orderBy: { createdAt: "asc" } });
  if (!admin) throw new Error("No administrator available.");
  const email = normalizeEmail(process.argv[2] ?? "") || null;
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    throw new Error("Invalid email.");
  }
  if (!process.stdout.isTTY) throw new Error("Use a private interactive terminal to receive the link.");
  const invite = await issueInvite({
    email, origin, createdById: admin.id, days: 7, note: (process.argv[3] ?? "").trim().slice(0, 80),
  });
  process.stdout.write(invite.url + "\n");
}

main()
  .catch(() => { console.error("Invite creation failed. Check database, origin and mail configuration."); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
