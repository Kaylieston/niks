/**
 * Toạ độ xoắn ốc 3D thuần cho 25 món trang trí trên cây thông Three.js (để kiểm thử đơn vị độc lập không cần WebGL).
 * Ngày 1..24 xoắn đều 360° quanh các tán thông phía ngoài cùng; Ngày 25 là Ngôi Sao Bê-lem toả sáng ngay đỉnh cây.
 */
import { ADVENT_DAYS, type OrnamentKey } from "./advent";

export type Ornament3DSlot = {
  day: number;
  ornament: OrnamentKey;
  x: number;
  y: number;
  z: number;
  color: number;
  emissive: number;
  shape: "sphere" | "star" | "diamond";
};

/** Bán kính bề mặt tán thông ngoài cùng tại cao độ y ∈ [-1.18, 1.56] */
export function treeRadiusAtY(y: number): number {
  const t = Math.min(1, Math.max(0, (y - -1.18) / (1.56 - -1.18)));
  return 1.38 * (1 - t * 0.9) + 0.06;
}

const WEEK_PALETTE: Record<number, { colors: number[]; emissive: number[] }> = {
  // Tuần 1: Hy vọng — tím thạch anh, vàng champagne, ngọc lam, ngọc trai ấm
  1: { colors: [0xa678f2, 0xffd166, 0x38cbb8, 0xfff0cc], emissive: [0x4c248c, 0x7c5412, 0x13594f, 0x6b5628] },
  // Tuần 2: Bình an — xanh sapphire, vàng đồng, ngọc bích, ngọc trai
  2: { colors: [0x4ea8de, 0xf2be5c, 0x2ec4b6, 0xfff5dc], emissive: [0x174870, 0x6d470e, 0x11544d, 0x5c5340] },
  // Tuần 3: Vui mừng (Gaudete) — hồng đào rực rỡ, hồng sen, vàng ánh kim, đỏ dâu
  3: { colors: [0xff6b9d, 0xffb3c6, 0xffd166, 0xe63956], emissive: [0x781b3b, 0x6b283d, 0x7a5210, 0x6b1222] },
  // Tuần 4: Yêu thương — đỏ ruby, vàng rực, tím hoa cà, kem ngọc trai
  4: { colors: [0xe63946, 0xffcf56, 0xc77dff, 0xfff4d6], emissive: [0x75121a, 0x7a510c, 0x562380, 0x6b5628] },
  // Ngày 25: Ngôi Sao Bê-lem
  5: { colors: [0xffe699], emissive: [0xd99b26] },
};

const GOLDEN_ANGLE = 2.399963229728653; // ~137.5° phủ đều 360° không dính cụm

export function advent3DPositions(): Ornament3DSlot[] {
  const slots: Ornament3DSlot[] = [];

  for (let i = 0; i < 24; i++) {
    const dayObj = ADVENT_DAYS[i];
    const progress = i / 23; // 0 (dưới) -> 1 (gần đỉnh)
    const y = -0.96 + progress * 2.26; // -0.96 -> +1.30 (để thoáng chân cây cho hộp quà & đèn lồng)
    const r = treeRadiusAtY(y) + 0.14;
    const angle = i * GOLDEN_ANGLE;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const pal = WEEK_PALETTE[dayObj.week] ?? WEEK_PALETTE[4];
    const ci = i % pal.colors.length;
    const shape: Ornament3DSlot["shape"] = i % 6 === 0 ? "diamond" : "sphere";
    slots.push({
      day: dayObj.day,
      ornament: dayObj.ornament,
      x,
      y,
      z,
      color: pal.colors[ci],
      emissive: pal.emissive[ci],
      shape,
    });
  }

  // Ngày 25: Ngôi Sao Bê-lem toả sáng ngay đỉnh cây (phần lõm đáy ngôi sao ôm trọn chóp thông y ≈ 1.57)
  slots.push({
    day: 25,
    ornament: "bethlehem",
    x: 0,
    y: 1.56,
    z: 0,
    color: 0xffe699,
    emissive: 0xd99b26,
    shape: "star",
  });

  return slots;
}
