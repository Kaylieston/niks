/**
 * Hộp nhạc Giáng Sinh 3 bè (3 voices) thuần Web Audio — 100% offline:
 * - Voice 1: Răng lược hộp nhạc Thụy Sĩ (melody trong trẻo lấp lánh, mở rộng 3 quãng tám >36 nốt)
 * - Voice 2: Đàn hạc rải hợp âm (flowing arpeggiated harp harmony)
 * - Voice 3: Đệm hợp âm mùa đông êm dịu (warm velvet pad)
 * + Hiệu ứng vang phòng gỗ nhẹ (Web Audio Delay + Lowpass reverb) cho âm thanh ấm và sâu.
 */
import { useEffect, useState } from "react";
import { getSharedAudioContext, onSoundMute, primeAudio, setSoundEnabled } from "./chimes";

export type MusicScope = "advent" | "everywhere";
export const MUSIC_SCOPE_KEY = "niks-music-scope";

export type CarolEvent = {
  /** Bè 1: Giai điệu chính (MIDI — có thể nhiều nốt khi rải hoặc song âm) */
  melody: number[];
  /** Bè 2: Hợp âm rải đàn hạc (MIDI — rải nhẹ theo chuỗi) */
  harp?: number[];
  /** Bè 3: Hợp âm đệm trầm ấm (MIDI — chỉ ngân vào đầu ô nhịp lớn) */
  pad?: number[];
  /** Trường độ tính theo phách */
  beats: number;
};

export type Carol = {
  id: string;
  titleVi: string;
  titleEn: string;
  bpm: number;
  notes: CarolEvent[];
};

export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function getMusicScope(): MusicScope {
  if (typeof window === "undefined") return "advent";
  try {
    return localStorage.getItem(MUSIC_SCOPE_KEY) === "everywhere" ? "everywhere" : "advent";
  } catch {
    return "advent";
  }
}

export function setMusicScope(scope: MusicScope): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(MUSIC_SCOPE_KEY, scope);
  } catch {}
}

/** Rút gọn cú pháp soạn 3 bè cho các bản thánh ca đầy đủ */
const ev = (melody: number | number[], beats: number, harp?: number[], pad?: number[]): CarolEvent => ({
  melody: Array.isArray(melody) ? melody : [melody],
  beats,
  harp,
  pad,
});

/** Hợp âm đệm C trưởng / G trưởng / F trưởng / Am / Dm / Em / D7 / G7 ấm áp */
const C_H = [48, 55, 60, 64];
const C_P = [48, 55, 64];
const G_H = [43, 50, 55, 59];
const G_P = [43, 50, 59];
const G7_H = [43, 50, 53, 59];
const F_H = [41, 48, 53, 57];
const F_P = [41, 48, 57];
const Am_H = [45, 52, 57, 60];
const Am_P = [45, 52, 60];
const Dm_H = [50, 57, 62, 65];
const D7_H = [50, 54, 57, 60];
const Em_H = [40, 47, 52, 55];

/** 5 bản nhạc Giáng Sinh đầy đủ (phiên khúc + điệp khúc + biến tấu quãng tám cao) cho 3 bè */
export const CAROLS: readonly Carol[] = [
  /* 1. SILENT NIGHT — Đêm Thánh Vô Cùng (Full verse + sparkling high-octave celesta reprise) */
  {
    id: "silent-night",
    titleVi: "Đêm Thánh Vô Cùng",
    titleEn: "Silent Night",
    bpm: 80,
    notes: [
      // Khúc dạo hộp nhạc ngắn lấp lánh
      ev([79, 76], 1, [48, 55, 60], C_P), ev(72, 1, [64]), ev(76, 1, [67]),
      // Lời 1 (quãng giữa ấm áp)
      ev(67, 1.5, C_H, C_P), ev(69, 0.5), ev(67, 1, [60, 64]),
      ev(64, 3, [48, 55, 60, 64]),
      ev(67, 1.5, C_H, C_P), ev(69, 0.5), ev(67, 1, [60, 64]),
      ev(64, 3, [48, 55, 60, 64]),
      ev(74, 2, G7_H, G_P), ev(74, 1, [59, 62]),
      ev(71, 3, G_H),
      ev(72, 2, C_H, C_P), ev(72, 1, [60, 64]),
      ev(67, 3, [48, 55, 64]),
      ev(69, 2, F_H, F_P), ev(69, 1, [57, 60]),
      ev(72, 1.5, F_H), ev(71, 0.5), ev(69, 1, [57, 60]),
      ev(67, 1.5, C_H, C_P), ev(69, 0.5), ev(67, 1, [60, 64]),
      ev(64, 3, [48, 55, 60]),
      ev(69, 2, F_H, F_P), ev(69, 1, [57, 60]),
      ev(72, 1.5, F_H), ev(71, 0.5), ev(69, 1, [57, 60]),
      ev(67, 1.5, C_H, C_P), ev(69, 0.5), ev(67, 1, [60, 64]),
      ev(64, 3, [48, 55, 60]),
      ev(74, 2, G7_H, G_P), ev(74, 1, [59, 62]),
      ev(77, 1.5, G7_H), ev(74, 0.5), ev(71, 1, [55, 59]),
      ev(72, 3, C_H, C_P),
      ev([76, 72], 3, [48, 55, 60, 67]),
      ev(72, 1, C_H, G_P), ev(67, 1, [55, 60]), ev(64, 1, [52, 55]),
      ev(67, 1.5, G7_H, G_P), ev(65, 0.5), ev(62, 1, [53, 59]),
      ev([60, 64], 3, C_H, C_P),
      // Biến tấu quãng tám cao (hộp nhạc pha lê lấp lánh!)
      ev([79, 67], 1.5, C_H, C_P), ev(81, 0.5), ev(79, 1, [64, 67]),
      ev([76, 64], 3, [48, 55, 60, 67]),
      ev([86, 74], 2, G7_H, G_P), ev(86, 1, [62, 67]),
      ev([83, 71], 3, G_H),
      ev([84, 72], 2, C_H, C_P), ev(84, 1, [64, 67]),
      ev([79, 67], 3, [48, 55, 64]),
      ev([81, 69], 2, F_H, F_P), ev(81, 1, [60, 65]),
      ev([84, 72], 1.5, F_H), ev(83, 0.5), ev(81, 1, [60, 65]),
      ev([79, 67], 1.5, C_H, C_P), ev(81, 0.5), ev(79, 1, [64, 67]),
      ev([76, 64], 3, [48, 55, 60]),
      ev([86, 74], 2, G7_H, G_P), ev(86, 1, [62, 67]),
      ev([89, 77], 1.5, G7_H), ev(86, 0.5), ev(83, 1, [59, 62]),
      ev([84, 72], 3, C_H, C_P),
      ev([88, 76], 3, [48, 55, 64, 72]),
      ev(84, 1, C_H, G_P), ev(79, 1, [60, 64]), ev(76, 1, [55, 60]),
      ev(79, 1.5, G7_H, G_P), ev(77, 0.5), ev(74, 1, [59, 62]),
      ev([72, 64, 60], 4.5, [48, 55, 60, 67], C_P),
    ],
  },

  /* 2. O HOLY NIGHT — Đêm Thánh (Soaring verse + majestic chorus with rolling harp) */
  {
    id: "o-holy-night",
    titleVi: "Đêm Thánh (O Holy Night)",
    titleEn: "O Holy Night",
    bpm: 76,
    notes: [
      // Phiên khúc 1: "O holy night, the stars are brightly shining"
      ev(64, 1.5, C_H, C_P), ev(64, 1), ev(64, 0.5),
      ev([67, 64], 2, C_H, C_P), ev(67, 1, [60, 64]),
      ev(69, 1.5, F_H, F_P), ev(69, 0.5), ev(65, 1, [53, 57]),
      ev(69, 1.5, F_H), ev(72, 1.5, [57, 60]),
      ev([67, 64], 1.5, C_H, C_P), ev(67, 0.5), ev(64, 1, [60]),
      ev(62, 1.5, G_H, G_P), ev(60, 1.5, [55, 59]),
      ev(64, 1.5, C_H, C_P), ev(65, 0.5), ev(67, 1, [60]),
      ev(65, 1.5, G7_H, G_P), ev(62, 1.5, [53, 59]),
      ev([60, 64], 3, C_H, C_P),
      // Phiên khúc 2: "Long lay the world in sin and error pining"
      ev(64, 1.5, C_H, C_P), ev(64, 1), ev(64, 0.5),
      ev([67, 64], 2, C_H), ev(67, 1, [60, 64]),
      ev(69, 1.5, F_H, F_P), ev(69, 0.5), ev(65, 1, [53, 57]),
      ev(69, 1.5, F_H), ev(72, 1.5, [57, 60]),
      ev(71, 1.5, Em_H, Am_P), ev(69, 0.5), ev(67, 1, [55, 59]),
      ev(66, 1.5, D7_H), ev(67, 1.5, [55, 59]),
      ev([69, 66], 1.5, D7_H, G_P), ev(67, 0.5), ev(66, 1, [54, 57]),
      ev([67, 62], 3, G_H, G_P),
      // Điệp khúc bùng sáng: "Fall on your knees! O hear the angel voices!"
      ev([71, 67], 1.5, G_H, G_P), ev(71, 0.5), ev(72, 1, [59, 62]),
      ev([74, 71], 1.5, G7_H), ev(74, 1.5, [59, 65]),
      ev([76, 72], 2, C_H, C_P), ev(72, 1, [64, 67]),
      ev([76, 72], 1.5, C_H), ev(79, 1.5, [64, 67]),
      ev([81, 77], 1.5, F_H, F_P), ev(79, 0.5), ev(77, 1, [60, 65]),
      ev([76, 72], 1.5, C_H, C_P), ev(74, 1.5, G_H),
      ev([79, 76], 2, C_H, C_P), ev(77, 1, [65, 69]),
      ev([76, 72], 1.5, C_H), ev(74, 1.5, G7_H, G_P),
      ev([76, 72], 2, C_H, C_P), ev(74, 1, [59, 62]),
      ev([72, 67, 64], 4, [48, 55, 60, 67], C_P),
    ],
  },

  /* 3. JOY TO THE WORLD — Phước Cho Nhân Loại (Full baroque music box + sparkling reprise) */
  {
    id: "joy-to-the-world",
    titleVi: "Phước Cho Nhân Loại",
    titleEn: "Joy to the World",
    bpm: 98,
    notes: [
      // Khúc 1
      ev([72, 64], 1, C_H, C_P), ev(71, 0.75, [55, 59]), ev(69, 0.25),
      ev([67, 64], 1.5, C_H, C_P), ev(65, 0.5, [53, 57]),
      ev([64, 60], 1, C_H), ev([62, 59], 1, G7_H, G_P), ev([60, 55], 1.5, C_H, C_P), ev(67, 0.5),
      ev([69, 65], 1.5, F_H, F_P), ev(69, 0.5), ev([71, 67], 1.5, G_H, G_P), ev(71, 0.5),
      ev([72, 67], 2.5, C_H, C_P), ev(72, 0.5),
      ev(72, 0.5, C_H), ev(71, 0.5), ev(69, 0.5, F_H), ev(67, 0.5),
      ev([67, 64], 0.75, C_H, C_P), ev(65, 0.25), ev(64, 0.5), ev(72, 0.5),
      ev(72, 0.5, C_H), ev(71, 0.5), ev(69, 0.5, F_H), ev(67, 0.5),
      ev([67, 64], 0.75, C_H, C_P), ev(65, 0.25), ev(64, 1),
      ev(64, 0.5, C_H), ev(64, 0.5), ev(64, 0.5), ev(64, 0.25), ev(65, 0.25),
      ev([67, 64], 1.5, C_H, C_P), ev(65, 0.25), ev(64, 0.25),
      ev(62, 0.5, G_H, G_P), ev(62, 0.5), ev(62, 0.5), ev(62, 0.25), ev(64, 0.25),
      ev([65, 62], 1.5, G7_H), ev(64, 0.25), ev(62, 0.25),
      ev(60, 0.5, C_H, C_P), ev([72, 64], 1.5, C_H), ev([69, 65], 0.5, F_H),
      ev([67, 64], 0.75, C_H), ev(65, 0.25), ev(64, 0.5), ev(65, 0.5, F_H),
      ev([64, 60], 1, C_H, C_P), ev([62, 59], 1, G7_H, G_P), ev([60, 64], 2, C_H, C_P),
      // Khúc 2 (quãng tám cao rộn rã!)
      ev([84, 72], 1, C_H, C_P), ev(83, 0.75, [62, 67]), ev(81, 0.25),
      ev([79, 76], 1.5, C_H, C_P), ev(77, 0.5, [65]),
      ev([76, 72], 1, C_H), ev([74, 71], 1, G7_H, G_P), ev([72, 67], 1.5, C_H, C_P), ev(79, 0.5),
      ev([81, 77], 1.5, F_H, F_P), ev(81, 0.5), ev([83, 79], 1.5, G_H, G_P), ev(83, 0.5),
      ev([84, 76, 72], 3, [48, 55, 60, 67], C_P),
      ev(76, 0.5, C_H), ev(77, 0.5, F_H), ev([76, 72], 1, C_H, C_P), ev([74, 71], 1, G7_H, G_P),
      ev([72, 67, 64], 3.5, [48, 55, 60, 64], C_P),
    ],
  },

  /* 4. WE WISH YOU A MERRY CHRISTMAS — Chúc Mừng Giáng Sinh (Verse + B-section "Good tidings" + Finale) */
  {
    id: "we-wish-you",
    titleVi: "Chúc Mừng Giáng Sinh",
    titleEn: "We Wish You a Merry Christmas",
    bpm: 112,
    notes: [
      // Section A
      ev(67, 1, [55]),
      ev([72, 64], 1, C_H, C_P), ev(72, 0.5), ev(74, 0.5), ev(72, 0.5), ev(71, 0.5),
      ev([69, 65], 1, F_H, F_P), ev(69, 1, [57, 60]), ev(69, 1),
      ev([74, 67], 1, G_H, G_P), ev(74, 0.5), ev(76, 0.5), ev(74, 0.5), ev(72, 0.5),
      ev([71, 67], 1, G_H), ev(67, 1, [55, 59]), ev(67, 1),
      ev([76, 72], 1, C_H, C_P), ev(76, 0.5), ev(77, 0.5), ev(76, 0.5), ev(74, 0.5),
      ev([72, 69], 1, Am_H, Am_P), ev(69, 1, [57, 60]), ev(67, 0.5), ev(67, 0.5),
      ev([69, 65], 1, F_H, F_P), ev([74, 67], 1, G7_H, G_P), ev(71, 1, [59, 62]),
      ev([72, 64], 2, C_H, C_P), ev(67, 1),
      // Section B: "Good tidings we bring to you and your kin"
      ev([72, 64], 1, C_H, C_P), ev(72, 1, [60, 64]), ev(72, 1),
      ev([71, 67], 2, G_H, G_P), ev(71, 1, [59, 62]),
      ev([72, 69], 1, Am_H, Am_P), ev(71, 1, [59, 62]), ev(69, 1, [57, 60]),
      ev([67, 62], 2, G_H, G_P), ev(74, 1),
      ev([76, 72], 1, C_H, C_P), ev(74, 0.5), ev(74, 0.5), ev(72, 0.5), ev(72, 0.5),
      ev([79, 71], 1, G_H, G_P), ev(67, 1, [55, 59]), ev(67, 0.5), ev(67, 0.5),
      ev([69, 65], 1, F_H, F_P), ev([74, 67], 1, G7_H, G_P), ev(71, 1, [59, 62]),
      ev([72, 64], 2, C_H, C_P), ev(79, 1),
      // High-sparkle Finale
      ev([84, 76], 1, C_H, C_P), ev(84, 0.5), ev(86, 0.5), ev(84, 0.5), ev(83, 0.5),
      ev([81, 77], 1, F_H, F_P), ev(81, 1, [65, 69]), ev(81, 1),
      ev([86, 79], 1, G_H, G_P), ev(86, 0.5), ev(88, 0.5), ev(86, 0.5), ev(84, 0.5),
      ev([83, 79], 1, G_H), ev(79, 1, [62, 67]), ev(79, 1),
      ev([88, 84], 1, C_H, C_P), ev(88, 0.5), ev(89, 0.5), ev(88, 0.5), ev(86, 0.5),
      ev([84, 81], 1, Am_H, Am_P), ev(81, 1, [60, 64]), ev(79, 0.5), ev(79, 0.5),
      ev([81, 77], 1, F_H, F_P), ev([86, 79], 1, G7_H, G_P), ev(83, 1, [67]),
      ev([84, 76, 72], 3.5, [48, 55, 60, 67], C_P),
    ],
  },

  /* 5. JINGLE BELLS — Chuông Ngân Vang (Verse "Dashing through the snow" + Full Sparkling Chorus) */
  {
    id: "jingle-bells",
    titleVi: "Chuông Ngân Vang (Jingle Bells)",
    titleEn: "Jingle Bells",
    bpm: 120,
    notes: [
      // Phiên khúc: "Dashing through the snow, in a one-horse open sleigh"
      ev(67, 1, [55]), ev(76, 1, C_H, C_P), ev(74, 1), ev(72, 1, [60, 64]),
      ev([67, 64], 3, C_H, C_P), ev(67, 0.5), ev(67, 0.5),
      ev(67, 1, [55]), ev(76, 1, C_H, C_P), ev(74, 1), ev(72, 1, [60, 64]),
      ev([69, 65], 3, F_H, F_P), ev(69, 1),
      ev(69, 1, F_H), ev(77, 1, F_H, F_P), ev(76, 1), ev(74, 1, [57, 62]),
      ev([71, 67], 3, G_H, G_P), ev(71, 1),
      ev(79, 1, G7_H), ev(79, 1, G7_H, G_P), ev(77, 1), ev(74, 1, [59, 62]),
      ev([76, 72], 3, C_H, C_P), ev(67, 1),
      ev(67, 1), ev(76, 1, C_H, C_P), ev(74, 1), ev(72, 1, [60, 64]),
      ev([67, 64], 3, C_H, C_P), ev(67, 1),
      ev(67, 1), ev(76, 1, C_H, C_P), ev(74, 1), ev(72, 1, [60, 64]),
      ev([69, 65], 3, F_H, F_P), ev(69, 1),
      ev(69, 1), ev(77, 1, F_H, F_P), ev(76, 1), ev(74, 1, Dm_H),
      ev([79, 71], 1, G_H, G_P), ev(79, 1), ev(79, 1), ev(79, 1, [62, 67]),
      ev(81, 1, G7_H), ev(79, 1, G7_H, G_P), ev(77, 1), ev(74, 1),
      ev([72, 67], 3, C_H, C_P), ev(79, 1),
      // Điệp khúc: "Jingle bells, jingle bells!"
      ev([76, 72], 1, C_H, C_P), ev(76, 1), ev([76, 72], 2, [55, 60, 64]),
      ev([76, 72], 1, C_H, C_P), ev(76, 1), ev([76, 72], 2, [55, 60, 64]),
      ev([76, 72], 1, C_H, C_P), ev(79, 1), ev([72, 64], 1.5, C_H), ev(74, 0.5), ev([76, 72], 3, [48, 55, 60, 64], C_P),
      ev([77, 69], 1, F_H, F_P), ev(77, 1), ev([77, 69], 1.5, F_H), ev(77, 0.5),
      ev([77, 72], 1, C_H, C_P), ev(76, 1), ev(76, 1, [60, 64]), ev(76, 0.5), ev(76, 0.5),
      ev([76, 71], 1, G_H, G_P), ev(74, 1), ev(74, 1, [59, 62]), ev(76, 1), ev([74, 67], 2, G_H), ev([79, 71], 2, G7_H),
      ev([88, 76], 1, C_H, C_P), ev(88, 1), ev([88, 76], 2, [60, 64, 67]),
      ev([88, 76], 1, C_H, C_P), ev(88, 1), ev([88, 76], 2, [60, 64, 67]),
      ev([88, 76], 1, C_H, C_P), ev(91, 1), ev([84, 72], 1.5, C_H), ev(86, 0.5), ev([88, 76], 3, [48, 55, 64], C_P),
      ev([89, 77], 1, F_H, F_P), ev(89, 1), ev([89, 77], 1.5, F_H), ev(89, 0.5),
      ev([89, 76], 1, C_H, C_P), ev(88, 1), ev(88, 1), ev(88, 0.5), ev(88, 0.5),
      ev([91, 79], 1, G7_H, G_P), ev(91, 1), ev([89, 77], 1), ev([86, 74], 1),
      ev([84, 76, 72], 3.5, [48, 55, 60, 67], C_P),
    ],
  },
];

/* ================= 3 BÈ NHẠC CỤ THUẦN WEB AUDIO ================= */

/** Voice 1: Răng lược hộp nhạc Thụy Sĩ (metallic chime transient + bell body + crystalline overtone) */
function playMusicBoxTine(ctx: AudioContext, freq: number, t0: number, peak: number, dur: number, dest: AudioNode) {
  const fundamental = ctx.createOscillator();
  const harmonic2 = ctx.createOscillator();
  const tinePing = ctx.createOscillator();

  const g1 = ctx.createGain();
  const g2 = ctx.createGain();
  const gPing = ctx.createGain();

  fundamental.type = "triangle";
  fundamental.frequency.setValueAtTime(freq, t0);

  harmonic2.type = "sine";
  harmonic2.frequency.setValueAtTime(freq * 2, t0);

  // Tiếng gảy răng lược pha lê siêu mảnh (3× overtone, tắt nhanh sau 75ms)
  tinePing.type = "sine";
  tinePing.frequency.setValueAtTime(freq * 3, t0);

  g1.gain.setValueAtTime(0.0001, t0);
  g1.gain.linearRampToValueAtTime(peak, t0 + 0.006);
  g1.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  g2.gain.setValueAtTime(0.0001, t0);
  g2.gain.linearRampToValueAtTime(peak * 0.34, t0 + 0.005);
  g2.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.65);

  gPing.gain.setValueAtTime(0.0001, t0);
  gPing.gain.linearRampToValueAtTime(peak * 0.16, t0 + 0.003);
  gPing.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.085);

  fundamental.connect(g1).connect(dest);
  harmonic2.connect(g2).connect(dest);
  tinePing.connect(gPing).connect(dest);

  fundamental.start(t0);
  harmonic2.start(t0);
  tinePing.start(t0);
  fundamental.stop(t0 + dur + 0.04);
  harmonic2.stop(t0 + dur * 0.7 + 0.04);
  tinePing.stop(t0 + 0.1);
}

/** Voice 2: Đàn hạc rải hợp âm ấm áp (warm plucked sine+triangle qua lowpass dịu) */
function playHarpPluck(ctx: AudioContext, freq: number, t0: number, peak: number, dur: number, dest: AudioNode) {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const g = ctx.createGain();

  osc.type = "triangle";
  osc.frequency.setValueAtTime(freq, t0);
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(Math.min(2600, freq * 3.4), t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.4), t0 + dur);

  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc.connect(filter).connect(g).connect(dest);
  osc.start(t0);
  osc.stop(t0 + dur + 0.04);
}

/** Voice 3: Đệm mùa đông êm dịu (soft cathedral bell pad) */
function playWinterPad(ctx: AudioContext, freq: number, t0: number, peak: number, dur: number, dest: AudioNode) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, t0);

  const attack = Math.min(0.45, dur * 0.35);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc.connect(g).connect(dest);
  osc.start(t0);
  osc.stop(t0 + dur + 0.06);
}

export type MusicBoxSnapshot = {
  playing: boolean;
  carolIndex: number;
  carol: Carol;
};

class ChristmasMusicBox {
  private playing = false;
  private carolIndex = 0;
  private displayedCarolIndex = 0;
  private noteIndex = 0;
  private nextTime = 0;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private titleTimer: ReturnType<typeof setTimeout> | null = null;
  private masterGain: GainNode | null = null;
  private wetChain: AudioNode[] = [];
  private boundCtx: AudioContext | null = null;
  private listeners = new Set<() => void>();
  private hooksBound = false;

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  private ensureHooks() {
    if (this.hooksBound) return;
    this.hooksBound = true;
    onSoundMute(() => {
      if (this.playing) this.pause();
    });
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden" && this.playing) {
          this.pause();
        }
      });
    }
  }

  private fadeOutAndDetachMaster() {
    if (this.titleTimer) {
      clearTimeout(this.titleTimer);
      this.titleTimer = null;
    }
    if (this.masterGain && this.boundCtx) {
      const oldGain = this.masterGain;
      const oldWet = this.wetChain;
      const ctx = this.boundCtx;
      this.masterGain = null;
      this.wetChain = [];
      try {
        const now = ctx.currentTime;
        const cur = Math.max(0.0001, oldGain.gain.value);
        oldGain.gain.cancelScheduledValues(now);
        oldGain.gain.setValueAtTime(cur, now);
        oldGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        setTimeout(() => {
          try { oldGain.disconnect(); } catch {}
          oldWet.forEach((n) => { try { n.disconnect(); } catch {} });
        }, 280);
      } catch {}
    }
  }

  /** Tạo bus hộp nhạc có độ vang phòng gỗ nhẹ (delay 230ms + lowpass 2.4kHz + feedback 0.24) */
  private createFreshMaster(ctx: AudioContext): GainNode {
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.connect(ctx.destination);

    // Nhánh vang hộp nhạc ấm áp (không tốn CPU, chạy 100% offline)
    const wet: AudioNode[] = [];
    try {
      const delay = ctx.createDelay(0.6);
      delay.delayTime.setValueAtTime(0.23, ctx.currentTime);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(2400, ctx.currentTime);
      const fb = ctx.createGain();
      fb.gain.setValueAtTime(0.24, ctx.currentTime);
      const wetGain = ctx.createGain();
      wetGain.gain.setValueAtTime(0.26, ctx.currentTime);

      master.connect(delay);
      delay.connect(lp);
      lp.connect(fb);
      fb.connect(delay);
      lp.connect(wetGain);
      wetGain.connect(ctx.destination);
      wet.push(delay, lp, fb, wetGain);
    } catch {}

    this.masterGain = master;
    this.wetChain = wet;
    this.boundCtx = ctx;
    return master;
  }

  private scheduleAhead = () => {
    if (!this.playing) return;
    const ctx = getSharedAudioContext();
    if (!ctx) { this.pause(); return; }
    const master = this.masterGain && this.boundCtx === ctx ? this.masterGain : this.createFreshMaster(ctx);
    const lookahead = 0.24;

    if (this.nextTime < ctx.currentTime) {
      this.nextTime = ctx.currentTime + 0.05;
    }

    while (this.nextTime < ctx.currentTime + lookahead) {
      const carol = CAROLS[this.carolIndex];
      const item = carol.notes[this.noteIndex];
      const beatSec = 60 / carol.bpm;
      const t0 = Math.max(ctx.currentTime, this.nextTime);
      const noteSec = item.beats * beatSec;

      // Bè 1: Hộp nhạc Thụy Sĩ (giai điệu chính + nốt hoà âm)
      const tineDur = Math.min(2.4, Math.max(0.65, noteSec * 1.25));
      item.melody.forEach((m, i) => {
        const peak = i === 0 ? 0.48 : 0.25;
        playMusicBoxTine(ctx, midiToHz(m), t0 + i * 0.018, peak, tineDur, master);
      });

      // Bè 2: Đàn hạc rải hợp âm mềm mại
      if (item.harp && item.harp.length > 0) {
        const harpDur = Math.min(2.2, Math.max(0.85, noteSec * 1.3));
        item.harp.forEach((m, i) => {
          playHarpPluck(ctx, midiToHz(m), t0 + i * 0.055, 0.16, harpDur, master);
        });
      }

      // Bè 3: Đệm hợp âm mùa đông êm dịu
      if (item.pad && item.pad.length > 0) {
        const padDur = Math.min(3.4, Math.max(1.5, noteSec * 1.9));
        item.pad.forEach((m) => {
          playWinterPad(ctx, midiToHz(m), t0, 0.065, padDur, master);
        });
      }

      this.nextTime += noteSec;
      this.noteIndex++;
      if (this.noteIndex >= carol.notes.length) {
        this.noteIndex = 0;
        const nextIdx = (this.carolIndex + 1) % CAROLS.length;
        this.carolIndex = nextIdx;
        this.nextTime += 1.5; // Khoảng lặng êm ái giữa các bản nhạc
        const waitMs = Math.max(0, Math.round((this.nextTime - ctx.currentTime) * 1000));
        if (this.titleTimer) clearTimeout(this.titleTimer);
        this.titleTimer = setTimeout(() => {
          this.titleTimer = null;
          if (!this.playing) return;
          this.displayedCarolIndex = nextIdx;
          this.notify();
        }, waitMs);
      }
    }
  };

  getSnapshot(): MusicBoxSnapshot {
    return {
      playing: this.playing,
      carolIndex: this.displayedCarolIndex,
      carol: CAROLS[this.displayedCarolIndex],
    };
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }

  start(carolIdx?: number): boolean {
    if (typeof window === "undefined") return false;
    if (typeof carolIdx === "number" && carolIdx >= 0 && carolIdx < CAROLS.length) {
      this.carolIndex = carolIdx;
      this.displayedCarolIndex = carolIdx;
      this.noteIndex = 0;
    }
    setSoundEnabled(true);
    primeAudio();
    const ctx = getSharedAudioContext();
    if (!ctx) return false;

    this.ensureHooks();
    this.fadeOutAndDetachMaster();
    const master = this.createFreshMaster(ctx);
    const now = ctx.currentTime;
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.18, now + 0.28);

    this.playing = true;
    this.displayedCarolIndex = this.carolIndex;
    this.nextTime = now + 0.06;
    if (this.timerId) clearInterval(this.timerId);
    this.scheduleAhead();
    this.timerId = setInterval(this.scheduleAhead, 90);
    this.notify();
    return true;
  }

  pause(): void {
    if (!this.playing && !this.timerId) return;
    this.playing = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.fadeOutAndDetachMaster();
    this.notify();
  }

  toggle(): boolean {
    if (this.playing) {
      this.pause();
      return false;
    }
    return this.start();
  }

  selectCarol(idx: number): Carol {
    const safe = ((Math.floor(idx) % CAROLS.length) + CAROLS.length) % CAROLS.length;
    this.carolIndex = safe;
    this.displayedCarolIndex = safe;
    this.noteIndex = 0;
    if (this.playing) {
      this.start(safe);
    } else {
      this.notify();
    }
    return CAROLS[safe];
  }

  nextCarol(): Carol {
    return this.selectCarol(this.displayedCarolIndex + 1);
  }

  prevCarol(): Carol {
    return this.selectCarol(this.displayedCarolIndex - 1);
  }
}

export const musicBox = new ChristmasMusicBox();

export function useMusicBox(): MusicBoxSnapshot {
  const [snap, setSnap] = useState<MusicBoxSnapshot>(() => musicBox.getSnapshot());
  useEffect(() => {
    setSnap(musicBox.getSnapshot());
    return musicBox.subscribe(() => setSnap(musicBox.getSnapshot()));
  }, []);
  return snap;
}
