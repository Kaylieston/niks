/** Logic chủ đề lễ hội: tự động bật Giáng sinh từ 25/11 đến 5/1, có thể bật/tắt trong Cài đặt hoặc ?xmas=1/0. */

export type ThemePref = "auto" | "xmas" | "off";
export type SkyPhaseKey = "am" | "day" | "pm";

const SKY_TOP: Record<SkyPhaseKey, string> = {
  am: "#FCE1D4",
  day: "#FFF7E6",
  pm: "#1E2A3A",
};

const XMAS_TOP: Record<SkyPhaseKey, string> = {
  am: "#1F4A3C",
  day: "#1F4A3C",
  pm: "#122B23",
};

/** Mùa Giáng sinh tự động: từ 25/11 đến hết 5/1 theo giờ địa phương */
export function isChristmasSeason(d: Date = new Date()): boolean {
  const m = d.getMonth(); // 0 = Jan, 10 = Nov, 11 = Dec
  const day = d.getDate();
  return (m === 10 && day >= 25) || m === 11 || (m === 0 && day <= 5);
}

export function parseThemePref(raw: string | null | undefined): ThemePref {
  if (raw === "auto" || raw === "xmas" || raw === "off") return raw;
  return "auto";
}

export function parseXmasOverride(search: string): boolean | null {
  try {
    const v = new URLSearchParams(search).get("xmas");
    if (v === "1") return true;
    if (v === "0") return false;
  } catch {}
  return null;
}

export function resolveChristmas(
  pref: ThemePref,
  override: boolean | null,
  d: Date = new Date()
): boolean {
  if (override !== null) return override;
  if (pref === "xmas") return true;
  if (pref === "off") return false;
  return isChristmasSeason(d);
}

export function statusBarColor(phase: SkyPhaseKey, xmas: boolean): string {
  return xmas ? XMAS_TOP[phase] : SKY_TOP[phase];
}
