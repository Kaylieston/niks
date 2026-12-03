import { digestInviteToken, generateInviteCode, inviteExpiresAt } from "./invites";
import { prisma } from "./prisma";

export class InviteDeliveryError extends Error {}

export async function issueInvite({ createdById, email, note, days, origin }: {
  createdById: string; email: string | null; note: string; days: number; origin: string;
}) {
  const code = generateInviteCode();
  const proof = email ? generateInviteCode() : undefined;
  const apiKey = process.env.RESEND_API_KEY;
  const sender = process.env.INVITE_FROM_EMAIL;
  if (proof && (!apiKey || !sender)) throw new InviteDeliveryError();

  // Bound invites remain inactive until their independent mailbox proof is sent.
  const invite = await prisma.invite.create({
    data: { createdById, email, note, codeDigest: digestInviteToken(code), expiresAt: inviteExpiresAt(new Date(), days) },
    select: { id: true, email: true, expiresAt: true },
  });
  if (proof) {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
        headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: sender, to: [email], subject: "Niks invite verification",
          text: "Enter this verification code on the Niks signup page after receiving your separate invite link: " + proof,
        }),
      });
      if (!response.ok) throw new InviteDeliveryError();
      const activated = await prisma.invite.updateMany({
        where: { id: invite.id, revokedAt: null },
        data: { proofDigest: digestInviteToken(proof) },
      });
      if (!activated.count) throw new InviteDeliveryError();
    } catch {
      await prisma.invite.updateMany({ where: { id: invite.id }, data: { revokedAt: new Date() } }).catch(() => {});
      throw new InviteDeliveryError();
    }
  }

  // Fragments stay out of HTTP request paths and access logs.
  const url = origin + "/sign-up#code=" + encodeURIComponent(code);
  return { ...invite, url };
}
