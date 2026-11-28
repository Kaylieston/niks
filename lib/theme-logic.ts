/** Logic chủ đề lễ hội: tự động bật Giáng sinh từ 1/12 đến 5/1, có thể bật sớm bằng cách chạm bí mật hoặc trong Cài đặt. */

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

/** Mùa Giáng sinh tự động: từ 1/12 đến hết 5/1 theo giờ địa phương */
export function isChristmasSeason(d: Date = new Date()): boolean {
  const m = d.getMonth(); // 0 = Jan, 11 = Dec
  const day = d.getDate();
  return m === 11 || (m === 0 && day <= 5);
}

/** Hiện mục Cài đặt lễ hội khi đã vào mùa (1/12–5/1) hoặc đã mở khoá sớm bằng chạm bí mật / ?xmas=1 */
export function shouldShowHolidaySetting(
  pref: ThemePref,
  override: boolean | null,
  d: Date = new Date()
): boolean {
  return isChristmasSeason(d) || pref === "xmas" || override === true;
}

/** Trạng thái tiếp theo khi kích hoạt công tắc bí mật */
export function nextSecretThemePref(currentlyXmas: boolean): ThemePref {
  return currentlyXmas ? "off" : "xmas";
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
