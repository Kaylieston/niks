/**
 * Toạ độ xoắn ốc 3D thuần cho 25 món trang trí trên cây thông Three.js (để kiểm thử đơn vị độc lập không cần WebGL).
 * Ngày 1..24 xoắn dần từ tán dưới lên đỉnh theo góc vàng; Ngày 25 là Ngôi Sao Bê-lem trên đỉnh cây.
 */
import { ADVENT_DAYS } from "./advent";

export type Ornament3DSlot = {
  day: number;
  x: number;
  y: number;
  z: number;
  color: number;
  emissive: number;
  shape: "sphere" | "star" | "diamond";
};

/** Bán kính bề mặt tán thông tại cao độ y ∈ [-1.45, 1.55], ôm sát tán trên đến đỉnh */
export function treeRadiusAtY(y: number): number {
  const t = Math.min(1, Math.max(0, (y - -1.45) / (1.55 - -1.45)));
  return 1.42 * (1 - t * 0.91) + 0.05;
}

const WEEK_PALETTE: Record<number, { colors: number[]; emissive: number }> = {
  1: { colors: [0x9b7bd4, 0xf2c97d, 0xfff3d1], emissive: 0x3b245e }, // Hope (violet & gold)
  2: { colors: [0x7e94c8, 0xfff5dc, 0xe8bd6a], emissive: 0x253459 }, // Peace (celestial & pearl)
  3: { colors: [0xe67c98, 0xf7b2c4, 0xffe08a], emissive: 0x5c1d30 }, // Joy (Gaudete rose & gold)
  4: { colors: [0xc93345, 0xf2c97d, 0xfff4d6], emissive: 0x58131d }, // Love (crimson & champagne)
  5: { colors: [0xffe699], emissive: 0xb88628 },                     // Christmas Star
};

const GOLDEN_ANGLE = 2.399963229728653; // ~137.5° giúp 24 quả châu phủ đều 360° không dính cụm

export function advent3DPositions(): Ornament3DSlot[] {
  const slots: Ornament3DSlot[] = [];

  for (let i = 0; i < 24; i++) {
    const dayObj = ADVENT_DAYS[i];
    const progress = i / 23; // 0 (dưới) -> 1 (gần đỉnh)
    const y = -1.22 + progress * 2.48; // -1.22 -> +1.26
    const r = treeRadiusAtY(y) + 0.12;
    const angle = i * GOLDEN_ANGLE;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const pal = WEEK_PALETTE[dayObj.week] ?? WEEK_PALETTE[4];
    const color = pal.colors[i % pal.colors.length];
    const shape: Ornament3DSlot["shape"] = i % 5 === 0 ? "diamond" : i % 4 === 0 ? "star" : "sphere";
    slots.push({ day: dayObj.day, x, y, z, color, emissive: pal.emissive, shape });
  }

  // Ngày 25: Ngôi Sao Bê-lem toả sáng ngay đỉnh cây
  slots.push({
    day: 25,
    x: 0,
    y: 1.78,
    z: 0,
    color: 0xffe699,
    emissive: 0xc9922a,
    shape: "star",
  });

  return slots;
}
