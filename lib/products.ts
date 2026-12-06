import { parseKey } from "./dates";
import type { Product } from "./types";

/** Hạn dùng sau khi mở nắp: phần đã dùng (0–1), số ngày còn lại, ngày hết hạn */
export function paoInfo(p: Pick<Product, "openedAt" | "paoMonths">) {
  if (!p.openedAt || !p.paoMonths) return null;
  const opened = parseKey(p.openedAt);
  const end = new Date(opened); end.setMonth(end.getMonth() + p.paoMonths);
  const now = new Date();
  const used = Math.min(1, Math.max(0, (now.getTime() - opened.getTime()) / (end.getTime() - opened.getTime())));
  const days = Math.ceil((end.getTime() - now.getTime()) / 86400000);
  return { used, days, end, soon: days <= 30 };
}
