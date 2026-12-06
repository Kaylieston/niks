import { NextRequest } from "next/server";
import { isAPIError } from "better-auth/api";
import { apiError } from "@/lib/api-utils";
import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import { guardMutation } from "@/lib/request-security";

const handler = toNextJsHandler(auth);
const sessionResponses = new Set(["sign-in/email", "change-password", "get-session", "list-sessions"]);

function omitToken(value: unknown) {
  if (!value || typeof value !== "object") return value;
  const safe = { ...value } as Record<string, unknown>;
  delete safe.token;
  if (safe.session && typeof safe.session === "object") {
    const session = { ...safe.session } as Record<string, unknown>;
    delete session.token;
    safe.session = session;
  }
  return safe;
}

async function browserResponse(req: NextRequest, response: Response) {
  const path = req.nextUrl.pathname.replace(/^\/api\/auth\//, "").replace(/\/$/, "");
  if (!response.ok || !sessionResponses.has(path) || !response.headers.get("content-type")?.includes("application/json")) {
    return response;
  }

  const payload = await response.json();
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  return Response.json(Array.isArray(payload) ? payload.map(omitToken) : omitToken(payload), {
    status: response.status, headers,
  });
}

async function safeAuthResponse(req: NextRequest, handle: (request: Request) => Promise<Response>) {
  try {
    return await browserResponse(req, await handle(req));
  } catch (err) {
    if (isAPIError(err) && err.statusCode >= 400 && err.statusCode < 500) {
      return Response.json(err.body ?? { message: "Authentication failed" }, {
        status: err.statusCode, headers: err.headers,
      });
    }
    return apiError(err, "Authentication temporarily unavailable");
  }
}

export async function GET(req: NextRequest) {
  return safeAuthResponse(req, handler.GET);
}

export async function POST(req: NextRequest) {
  const denied = guardMutation(req, !req.nextUrl.pathname.replace(/\/$/, "").endsWith("/sign-out"));
  if (denied) return denied;
  return safeAuthResponse(req, handler.POST);
}
