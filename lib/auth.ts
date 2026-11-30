import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { isValidInternalSignupToken } from "./invites";
import { prisma } from "./prisma";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        defaultValue: "user",
        input: false,
      },
    },
  },
  session: {
    // Signed cookie cache: tránh query DB ở hầu hết các request trên serverless
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/sign-up/email") {
        const token = ctx.headers?.get("x-internal-signup");
        if (!isValidInternalSignupToken(token)) {
          throw new APIError("FORBIDDEN", {
            message: "Niks chỉ dành cho người được mời.",
          });
        }
      }
    }),
  },
  plugins: [nextCookies()], // luôn để cuối cùng để gắn cookie từ Next.js Server Actions / Route Handlers
});
