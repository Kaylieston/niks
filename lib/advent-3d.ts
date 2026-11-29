/**
 * Toạ độ xoắn ốc 3D thuần cho 25 món trang trí trên cây thông Three.js (để kiểm thử đơn vị độc lập không cần WebGL).
 * Ngày 1..24 xoắn dần từ tán dưới lên đỉnh theo góc vàng với bảng màu rực rỡ (ruby, ngọc lục bảo, sapphire, hồng đào, vàng champagne);
 * Ngày 25 là Ngôi Sao Bê-lem toả hào quang ngay đỉnh cây.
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
  return 1.44 * (1 - t * 0.91) + 0.05;
}

const WEEK_PALETTE: Record<number, { colors: number[]; emissive: number[] }> = {
  // Tuần 1: Hy vọng — tím thạch anh, vàng champagne, xanh ngọc lam, ngọc trai
  1: { colors: [0xa678f2, 0xffd166, 0x3ec9b6, 0xfff3d4], emissive: [0x4c248c, 0x7c5412, 0x13594f, 0x6b5628] },
  // Tuần 2: Bình an — xanh sapphire, trắng băng, vàng đồng, ngọc bích
  2: { colors: [0x4ea8de, 0xfff7e6, 0xf2be5c, 0x2ec4b6], emissive: [0x174870, 0x5c5340, 0x6d470e, 0x11544d] },
  // Tuần 3: Vui mừng (Gaudete) — hồng đào rực rỡ, hồng sen, vàng ánh kim, đỏ dâu
  3: { colors: [0xff6b9d, 0xffb3c6, 0xffd166, 0xe63956], emissive: [0x781b3b, 0x6b283d, 0x7a5210, 0x6b1222] },
  // Tuần 4: Yêu thương — đỏ ruby, vàng rực, kem ngọc trai, tím hoa cà
  4: { colors: [0xe63946, 0xffcf56, 0xfff4d6, 0xc77dff], emissive: [0x75121a, 0x7a510c, 0x6b5628, 0x562380] },
  // Ngày 25: Ngôi Sao Bê-lem
  5: { colors: [0xffe699], emissive: [0xd99b26] },
};

const GOLDEN_ANGLE = 2.399963229728653; // ~137.5° phủ đều 360° quanh tán cây

export function advent3DPositions(): Ornament3DSlot[] {
  const slots: Ornament3DSlot[] = [];

  for (let i = 0; i < 24; i++) {
    const dayObj = ADVENT_DAYS[i];
    const progress = i / 23; // 0 (dưới) -> 1 (gần đỉnh)
    const y = -1.16 + progress * 2.42; // -1.16 -> +1.26
    const r = treeRadiusAtY(y) + 0.19; // Nhô nổi bật phía trước tán lá thông để 25 quả châu Mùa Vọng luôn là tâm điểm
    const angle = i * GOLDEN_ANGLE;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const pal = WEEK_PALETTE[dayObj.week] ?? WEEK_PALETTE[4];
    const ci = i % pal.colors.length;
    const shape: Ornament3DSlot["shape"] = i % 5 === 0 ? "diamond" : i % 3 === 0 ? "star" : "sphere";
    slots.push({
      day: dayObj.day,
      x,
      y,
      z,
      color: pal.colors[ci],
      emissive: pal.emissive[ci],
      shape,
    });
  }

  // Ngày 25: Ngôi Sao Bê-lem toả sáng ngay đỉnh cây
  slots.push({
    day: 25,
    x: 0,
    y: 1.78,
    z: 0,
    color: 0xffe699,
    emissive: 0xd99b26,
    shape: "star",
  });

  return slots;
}
