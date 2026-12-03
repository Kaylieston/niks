import type { Prisma } from "@prisma/client";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { isValidInternalSignupToken } from "./invites";
import { prisma } from "./prisma";
import { trustedIpHeader } from "./rate-limit";
import { applicationOrigin } from "./request-security";

export function createAuth(database: Prisma.TransactionClient = prisma) {
  const inTransaction = database !== prisma;
  return betterAuth({
    baseURL: applicationOrigin(),
    database: prismaAdapter(database, { provider: "postgresql", transaction: !inTransaction }),
    emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128, autoSignIn: false },
    user: { additionalFields: { role: { type: "string", defaultValue: "user", input: false } } },
    advanced: { ipAddress: { ipAddressHeaders: trustedIpHeader ? [trustedIpHeader] : [] } },
    rateLimit: {
      enabled: true,
      storage: "database",
      customRules: { "/sign-in/email": { window: 60, max: 10 } },
    },
    session: { cookieCache: { enabled: false } },
    onAPIError: { throw: true },
    logger: {
      log(level) {
        if (level === "error" || level === "warn") console[level]("[niks-auth]", { level });
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/sign-up/email" && !isValidInternalSignupToken(ctx.headers?.get("x-internal-signup"))) {
          throw new APIError("FORBIDDEN", { message: "Niks chỉ dành cho người được mời." });
        }

        if (ctx.path === "/sign-out" || ctx.path === "/change-password") {
          const token = await ctx.getSignedCookie(ctx.context.authCookies.sessionToken.name, ctx.context.secret);
          const session = token ? await database.session.findUnique({ where: { token }, select: { userId: true } }) : null;
          if (session && session.userId !== ctx.headers?.get("x-niks-account")) {
            throw new APIError("CONFLICT", { message: "Account changed" });
          }
          // Better Auth treats an adapter deletion error as a successful cookie clear.
          // Revoke the verified token here, before that handler can return success.
          if (ctx.path === "/sign-out" && token && session) {
            await database.session.deleteMany({ where: { token, userId: session.userId } });
          }
        }
      }),
    },
    plugins: inTransaction ? [] : [nextCookies()],
  });
}

export const auth = createAuth();
