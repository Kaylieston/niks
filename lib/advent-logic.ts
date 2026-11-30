/** Logic thuần cho Lịch Mùa Vọng (1/12–25/12): mở khoá theo ngày, 5 ngọn nến, lưu trữ an toàn & ánh sáng routine. */
import { GOOD_DAY, dayStat } from "./habits";
import type { State } from "./types";

export type AdventOpenedMap = Record<string, number[]>;
export const ADVENT_STORAGE_KEY = "niks-advent-opened";
export const adventStorageKey = (userId?: string) => (userId ? `${ADVENT_STORAGE_KEY}:${userId}` : ADVENT_STORAGE_KEY);

/** Năm của mùa Giáng sinh hiện tại (1/1–5/1 vẫn thuộc mùa Giáng sinh năm trước để giữ trọn cây thông) */
export function adventSeasonYear(now: Date = new Date()): string {
  const m = now.getMonth();
  const d = now.getDate();
  if (m === 0 && d <= 5) return String(now.getFullYear() - 1);
  return String(now.getFullYear());
}

/**
 * Ngày Mùa Vọng cao nhất đã mở khoá (0 = chưa tới 1/12, 1..25 = đã mở đến ngày đó).
 * Hỗ trợ ?advent=1..25 để xem trước toàn bộ 25 ngày trước 1/12.
 */
export function adventCurrentDay(now: Date = new Date(), previewParam?: string | null): number {
  if (previewParam != null && /^\d{1,2}$/.test(previewParam.trim())) {
    const n = Number(previewParam.trim());
    if (n >= 1 && n <= 25) return n;
  }
  const m = now.getMonth();
  const d = now.getDate();
  if (m === 11) return Math.min(25, Math.max(1, d));
  if (m === 0 && d <= 5) return 25;
  return 0;
}

/** Số ngày còn lại đến 1/12 của năm hiện tại (0 nếu đã bước sang tháng 12) */
export function daysUntilAdvent(now: Date = new Date()): number {
  const m = now.getMonth();
  if (m === 11 || (m === 0 && now.getDate() <= 5)) return 0;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dec1 = new Date(now.getFullYear(), 11, 1);
  const diff = Math.round((dec1.getTime() - start.getTime()) / 86_400_000);
  return Math.max(0, diff);
}

/** Số ngọn nến Mùa Vọng đang thắp (1–4 theo 4 tuần Hy vọng / Bình an / Vui mừng / Yêu thương, 5 = thêm Nến Chúa Giáng Sinh ngày 25/12) */
export function adventCandlesLit(day: number): 0 | 1 | 2 | 3 | 4 | 5 {
  if (day <= 0) return 0;
  if (day <= 6) return 1;
  if (day <= 13) return 2;
  if (day <= 19) return 3;
  if (day <= 24) return 4;
  return 5;
}

/** Một ô lịch có được phép mở không (chỉ dựa vào ngày, không khoá theo routine) */
export function isDayUnlocked(day: number, currentDay: number): boolean {
  return Number.isInteger(day) && day >= 1 && day <= 25 && day <= currentDay;
}

/** Làm sạch dữ liệu ngày đã mở (loại bỏ giá trị lạ, lọc 1..25, sắp xếp tăng dần) */
export function sanitizeDayList(list: unknown): number[] {
  if (!Array.isArray(list)) return [];
  const set = new Set<number>();
  for (const item of list) {
    if (typeof item === "number" && Number.isInteger(item) && item >= 1 && item <= 25) {
      set.add(item);
    }
  }
  return [...set].sort((a, b) => a - b);
}

/** Làm sạch bản đồ { [year]: number[] } đọc từ Postgres Setting hoặc localStorage */
export function sanitizeAdventOpened(raw: unknown): AdventOpenedMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: AdventOpenedMap = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{4}$/.test(k)) continue;
    const clean = sanitizeDayList(v);
    if (clean.length) out[k] = clean;
  }
  return out;
}

/** Gộp danh sách ngày đã mở từ server và máy để không bao giờ mất món trang trí nào */
export function mergeOpenedDays(a: number[] | undefined, b: number[] | undefined): number[] {
  return sanitizeDayList([...(a ?? []), ...(b ?? [])]);
}

/** Gộp toàn bộ bản đồ các năm theo phép hợp để không ghi đè dữ liệu năm khác hoặc thiết bị khác */
export function mergeAdventMaps(a: AdventOpenedMap | undefined, b: AdventOpenedMap | undefined): AdventOpenedMap {
  const cleanA = sanitizeAdventOpened(a);
  const cleanB = sanitizeAdventOpened(b);
  const years = new Set([...Object.keys(cleanA), ...Object.keys(cleanB)]);
  const out: AdventOpenedMap = {};
  for (const y of years) {
    const merged = mergeOpenedDays(cleanA[y], cleanB[y]);
    if (merged.length) out[y] = merged;
  }
  return out;
}

/** Kiểm tra có đang ở chế độ xem trước ?advent=1..25 hay không (chế độ xem trước không lưu đè dữ liệu thật) */
export function isAdventPreviewParam(previewParam?: string | null): boolean {
  if (previewParam == null || !/^\d{1,2}$/.test(previewParam.trim())) return false;
  const n = Number(previewParam.trim());
  return n >= 1 && n <= 25;
}

/** Những ngày tháng 12 đạt >= 80% routine sẽ được tặng quầng sáng vàng sau món trang trí trên cây thông */
export function adventRoutineGlowDays(state: State, seasonYear: string): Set<number> {
  const glow = new Set<number>();
  for (let d = 1; d <= 25; d++) {
    const key = `${seasonYear}-12-${String(d).padStart(2, "0")}`;
    const s = dayStat(state, key);
    if (s.planned > 0 && s.ratio >= GOOD_DAY) glow.add(d);
  }
  return glow;
}
