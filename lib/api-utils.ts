import { NextRequest, NextResponse } from "next/server";
import type { ProductStatus, Scope } from "./defaults";

const SCOPES = new Set<string>(["face", "hair", "body"]);
const STATUSES = new Set<string>(["active", "paused", "empty", "wish"]);
const WEEKS = new Set<string>(["A", "B"]);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isScope(v: unknown): v is Scope {
  return typeof v === "string" && SCOPES.has(v);
}

export function isProductStatus(v: unknown): v is ProductStatus {
  return typeof v === "string" && STATUSES.has(v);
}

export function isWeek(v: unknown): v is "A" | "B" {
  return typeof v === "string" && WEEKS.has(v);
}

export function isDayIndex(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 6;
}

export function isRoutineSteps(value: unknown): value is { p: string; n?: string }[] {
  return Array.isArray(value) && value.length <= 100 && value.every((step: unknown) =>
    typeof step === "object" && step !== null &&
    "p" in step && typeof step.p === "string" && step.p.trim().length > 0 && step.p.length <= 128 &&
    (!("n" in step) || (typeof step.n === "string" && step.n.length <= 1000))
  );
}

export function isDateKey(v: unknown): v is string {
  if (typeof v !== "string" || !DATE_RE.test(v) || v.startsWith("0000-")) return false;
  const date = new Date(v + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === v;
}

export async function readJson<T = Record<string, unknown>>(req: NextRequest): Promise<T | null> {
  if (!req.body || Number(req.headers.get("content-length")) > 64 * 1024) return null;
  const reader = req.body.getReader();
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let bytes = 0;
    let json = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 64 * 1024) {
        void reader.cancel().catch(() => {});
        return null;
      }
      json += decoder.decode(value, { stream: true });
    }
    const parsed = JSON.parse(json + decoder.decode());
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as T : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export function isSectionKey(scope: Scope, key: unknown): key is string {
  return scope === "hair" ? key === "day" : key === "am" || key === "pm";
}

export function apiError(err: unknown, fallback = "Có lỗi xảy ra trên máy chủ"): NextResponse {
  const code = (err as { code?: string } | null)?.code;
  const name = (err as { name?: string } | null)?.name;
  if (code === "P2025") {
    return NextResponse.json({ error: "Không tìm thấy dữ liệu" }, { status: 404 });
  }
  if (code === "P2002" || code === "P2003" || name === "PrismaClientValidationError") {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ" }, { status: 400 });
  }
  const requestId = crypto.randomUUID();
  console.error("[niks-api]", { requestId, code: typeof code === "string" && /^P[0-9]{4}$/.test(code) ? code : "unexpected" });
  return NextResponse.json({ error: fallback, requestId }, { status: 500 });
}

export function validProductFields(body: Record<string, unknown>): boolean {
  const limits = { name: 200, group: 100, note: 1000, ingredients: 1000 };
  for (const [key, limit] of Object.entries(limits)) {
    const value = body[key];
    if (key in body && (typeof value !== "string" || value.length > limit ||
      ((key === "name" || key === "group") && !value.trim()))) return false;
  }
  const months = Number(body.paoMonths);
  return (!("openedAt" in body) || body.openedAt === "" || isDateKey(body.openedAt)) &&
    (!("paoMonths" in body) || ((typeof body.paoMonths === "number" || typeof body.paoMonths === "string") &&
      Number.isInteger(months) && months >= 0 && months <= 120)) &&
    (!("status" in body) || isProductStatus(body.status)) &&
    (!("scope" in body) || isScope(body.scope));
}
