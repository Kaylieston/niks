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
  return Array.isArray(value) && value.every((step: unknown) =>
    typeof step === "object" && step !== null &&
    "p" in step && typeof step.p === "string" && step.p.trim().length > 0 &&
    (!("n" in step) || typeof step.n === "string")
  );
}

export function isDateKey(v: unknown): v is string {
  return typeof v === "string" && DATE_RE.test(v);
}

export async function readJson<T = Record<string, unknown>>(req: NextRequest): Promise<T | null> {
  try {
    const parsed = await req.json();
    return parsed && typeof parsed === "object" ? (parsed as T) : null;
  } catch {
    return null;
  }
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
  console.error("[niks-api]", err);
  return NextResponse.json({ error: fallback }, { status: 500 });
}
