"use client";
/**
 * Lịch Mùa Vọng Cơ Đốc 25 ngày (1/12 – 25/12):
 * - Thẻ Mùa Vọng nhỏ gọn ở màn Hôm nay (5 ngọn nến Hy vọng · Bình an · Vui mừng · Yêu thương · Giáng Sinh)
 * - Bảng truyện toàn màn hình với Cây Thông treo 25 món trang trí SVG, lưới 25 ô lịch & thư niêm sáp đỏ ngày 24–25/12.
 */
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { ADVENT_DAYS, ADVENT_WEEKS, getAdventDay, type AdventDay, type OrnamentKey } from "@/lib/advent";
import type { PersonalLetter } from "@/lib/types";
import { adventCandlesLit, isDayUnlocked } from "@/lib/advent-logic";
import { getSoundEnabled, playChimeChord, setSoundEnabled } from "@/lib/chimes";
import { musicBox, useMusicBox, type MusicScope } from "@/lib/music-box";
import { haptic } from "@/lib/haptics";
import { useI18n } from "@/lib/i18n";
import { AdventTree3D } from "./AdventTree3D";
import { G } from "./art";

/* ================= 5 NGỌN NẾN MÙA VỌNG ================= */
export function AdventWreathSvg({ lit, compact }: { lit: 0 | 1 | 2 | 3 | 4 | 5; compact?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const gradId = `aw-flame-${uid}`;
  // 1: Hope (violet), 2: Peace (violet), 3: Joy (rose Gaudete), 4: Love (violet), 5: Christ (center white-gold)
  const candles = [
    { x: 18, h: 20, color: "#8B6BB8", on: lit >= 1 },
    { x: 35, h: 22, color: "#7B5BA8", on: lit >= 2 },
    { x: 55, h: 27, color: "#FFFBF4", on: lit >= 5, christ: true },
    { x: 75, h: 22, color: "#E07A94", on: lit >= 3 },
    { x: 92, h: 20, color: "#8B6BB8", on: lit >= 4 },
  ];
  return (
    <svg
      className={`advent-wreath ${compact ? "compact" : ""}`}
      width={compact ? 110 : 132}
      height={compact ? 48 : 58}
      viewBox="0 0 110 50"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={gradId} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#FFF7C8" stopOpacity=".95" />
          <stop offset=".5" stopColor="#FFD166" stopOpacity=".45" />
          <stop offset="1" stopColor="#FFD166" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Vòng lá thông xanh + quả tầm gửi */}
      <ellipse cx="55" cy="43" rx="48" ry="6.5" fill="#1F4F40" />
      <ellipse cx="55" cy="41.5" rx="43" ry="4.5" fill="#2D6A57" />
      <circle cx="26" cy="43" r="2.2" fill="#D43548" />
      <circle cx="45" cy="45" r="2.2" fill="#E5B55C" />
      <circle cx="66" cy="45" r="2.2" fill="#D43548" />
      <circle cx="84" cy="43" r="2.2" fill="#E5B55C" />
      {candles.map((c, idx) => {
        const top = 40 - c.h;
        return (
          <g key={idx}>
            {c.on && <circle className="advent-flame" cx={c.x} cy={top - 6} r={c.christ ? 12 : 9.5} fill={`url(#${gradId})`} />}
            <rect
              x={c.x - (c.christ ? 4.4 : 3.6)}
              y={top}
              width={c.christ ? 8.8 : 7.2}
              height={c.h}
              rx="2.2"
              fill={c.color}
              stroke={c.christ ? "#E5B55C" : "rgba(255,251,244,.32)"}
              strokeWidth={c.christ ? "1.1" : ".7"}
              opacity={c.on ? 1 : 0.45}
            />
            <line x1={c.x} y1={top} x2={c.x} y2={top - 2.6} stroke="#3B2B28" strokeWidth="1" />
            {c.on && (
              <path
                className="advent-flame"
                style={{ animationDelay: `${idx * 0.25}s` }}
                d={`M${c.x} ${top - 10.5} C${c.x + 3.2} ${top - 6} ${c.x + 2.4} ${top - 2.6} ${c.x} ${top - 2.6} C${c.x - 2.4} ${top - 2.6} ${c.x - 3.2} ${top - 6} ${c.x} ${top - 10.5}Z`}
                fill="#FFE699"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

/* ================= 25 MÓN TRANG TRÍ INLINE SVG ================= */
export function AdventOrnamentSvg({ kind, size = 34 }: { kind: OrnamentKey; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" className="advent-orn">
      {/* Móc treo vàng nhỏ cho món trang trí (trừ ngôi sao đỉnh cây) */}
      {kind !== "bethlehem" && (
        <path d="M18 1.5a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2" fill="none" stroke="#F2C97D" strokeWidth="1.5" />
      )}
      {renderOrnamentBody(kind)}
    </svg>
  );
}

function renderOrnamentBody(kind: OrnamentKey) {
  switch (kind) {
    case "candle":
      return (
        <>
          <circle cx="18" cy="21" r="11" fill="#6E2030" stroke="#F2C97D" strokeWidth="1.3" />
          <rect x="15.2" y="18" width="5.6" height="10" rx="1.6" fill="#FFFBF4" />
          <path d="M18 11.5c2 2.5 1.8 5 0 5.6-1.8-.6-2-3.1 0-5.6z" fill="#FFE699" />
        </>
      );
    case "star":
      return (
        <path d="M18 6.5l3.2 7.5 8.1.8-6.1 5.3 1.9 7.9-7.1-4.3-7.1 4.3 1.9-7.9-6.1-5.3 8.1-.8z" fill="#FFE699" stroke="#C99238" strokeWidth="1.1" />
      );
    case "dove":
      return (
        <>
          <circle cx="18" cy="20" r="11.5" fill="#234F41" stroke="#F2C97D" strokeWidth="1.3" />
          <path d="M11 22c2.8-5.5 7.5-7 13-5.2-2.2 2-3 4-1.5 6.4-3.8 1.4-8.2.8-11.5-1.2z" fill="#FFFBF4" />
          <path d="M15 17c-1-3.2 1-5.5 3.6-5.2-1 2.2-.2 4 1.4 5.2" fill="#F5E7D2" />
          <path d="M24 17l2.5-.8" stroke="#F2C97D" strokeWidth="1.4" strokeLinecap="round" />
        </>
      );
    case "angel":
      return (
        <>
          <path d="M18 18c-5.5-5-11-3.5-10 1.5 1 3.8 5.2 4 10 1zm0 0c5.5-5 11-3.5 10 1.5-1 3.8-5.2 4-10 1z" fill="#FFFBF4" opacity=".92" />
          <path d="M18 17l-5.5 12h11z" fill="#F2C97D" />
          <circle cx="18" cy="13.5" r="3.4" fill="#FCE6EA" />
          <ellipse cx="18" cy="9" rx="4.2" ry="1.3" fill="none" stroke="#FFE699" strokeWidth="1.3" />
        </>
      );
    case "wreath":
      return (
        <>
          <circle cx="18" cy="20" r="10.5" fill="none" stroke="#2D6A57" strokeWidth="5.2" />
          <circle cx="18" cy="20" r="10.5" fill="none" stroke="#1E4B3D" strokeWidth="1.4" strokeDasharray="3 3" />
          <circle cx="12" cy="14" r="1.8" fill="#E0485A" /><circle cx="24" cy="15" r="1.8" fill="#FFE699" />
          <circle cx="13" cy="26" r="1.8" fill="#FFE699" /><circle cx="23" cy="25" r="1.8" fill="#E0485A" />
          <path d="M18 10c-2.5-2.2-5-1.2-4.2.8.8 1.6 3 .8 4.2-.8zm0 0c2.5-2.2 5-1.2 4.2.8-.8 1.6-3 .8-4.2-.8z" fill="#C93345" />
        </>
      );
    case "lantern":
      return (
        <>
          <rect x="13" y="10" width="10" height="3" rx="1.2" fill="#B82D40" />
          <rect x="11.5" y="13" width="13" height="14" rx="2.5" fill="#1F4A3C" stroke="#F2C97D" strokeWidth="1.4" />
          <rect x="14" y="15.5" width="8" height="9" rx="1.5" fill="#FFE699" />
          <rect x="12" y="27" width="12" height="2.8" rx="1.2" fill="#B82D40" />
        </>
      );
    case "bell":
      return (
        <>
          <path d="M18 9c-5 0-7.5 4.2-8 10.5L8 25h20l-2-5.5C25.5 13.2 23 9 18 9z" fill="#F2C97D" stroke="#C59137" strokeWidth="1.1" />
          <circle cx="18" cy="26.5" r="2.6" fill="#C59137" />
          <path d="M13 21h10" stroke="#FFFBF4" strokeWidth="1.4" opacity=".65" />
        </>
      );
    case "manger":
      return (
        <>
          <circle cx="18" cy="20" r="11.5" fill="#1B3E33" stroke="#F2C97D" strokeWidth="1.3" />
          <path d="M18 10.5l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2z" fill="#FFE699" />
          <path d="M11 22h14l-2 5H13z" fill="#B67E4A" />
          <path d="M13 22l9 7M23 22l-9 7" stroke="#8C5932" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="18" cy="21" r="2.3" fill="#FFFBF4" />
        </>
      );
    case "heart":
      return (
        <>
          <path d="M18 29.5s-10-6.2-10-13a5.8 5.8 0 0 1 10-3.8A5.8 5.8 0 0 1 28 16.5c0 6.8-10 13-10 13z" fill="#C93345" stroke="#FFE699" strokeWidth="1.3" />
          <path d="M18 15.5l1.1 2.4 2.4 1.1-2.4 1.1-1.1 2.4-1.1-2.4-2.4-1.1 2.4-1.1z" fill="#FFE699" />
        </>
      );
    case "crown":
      return (
        <>
          <path d="M8.5 25l1.5-11 4.8 4.8L18 11l3.2 7.8L26 14l1.5 11z" fill="#F2C97D" stroke="#C59137" strokeWidth="1.1" strokeLinejoin="round" />
          <rect x="8.5" y="25" width="19" height="3.2" rx="1.4" fill="#B82D40" />
          <circle cx="18" cy="10.2" r="1.7" fill="#FFE699" />
        </>
      );
    case "snowflake":
      return (
        <g stroke="#FFFBF4" strokeWidth="1.8" strokeLinecap="round">
          <line x1="18" y1="8.5" x2="18" y2="30.5" />
          <line x1="8.5" y1="14" x2="27.5" y2="25" />
          <line x1="27.5" y1="14" x2="8.5" y2="25" />
          <circle cx="18" cy="19.5" r="3" fill="#FFE699" stroke="none" />
        </g>
      );
    case "pine":
      return (
        <>
          <rect x="16" y="26" width="4" height="4.5" rx="1" fill="#7D4F34" />
          <polygon points="18,9 9,27 27,27" fill="#2A6653" stroke="#F2C97D" strokeWidth="1.1" />
          <circle cx="18" cy="9" r="2.2" fill="#FFE699" />
          <circle cx="15" cy="20" r="1.6" fill="#FF6B7D" />
          <circle cx="21" cy="23" r="1.6" fill="#FFE699" />
        </>
      );
    case "scroll":
      return (
        <>
          <rect x="10" y="10.5" width="16" height="18" rx="2.5" fill="#FFF7E6" stroke="#D9A85B" strokeWidth="1.3" />
          <rect x="8.5" y="9.5" width="19" height="3.2" rx="1.5" fill="#E5B55C" />
          <rect x="8.5" y="26.5" width="19" height="3.2" rx="1.5" fill="#E5B55C" />
          <line x1="13.5" y1="16.5" x2="22.5" y2="16.5" stroke="#B82D40" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="13.5" y1="20.5" x2="21" y2="20.5" stroke="#786669" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="13.5" y1="24" x2="19.5" y2="24" stroke="#786669" strokeWidth="1.3" strokeLinecap="round" />
        </>
      );
    case "cocoa":
      return (
        <>
          <path d="M10 15h14v9.5a5.5 5.5 0 0 1-5.5 5.5h-3A5.5 5.5 0 0 1 10 24.5z" fill="#C93345" stroke="#FFE699" strokeWidth="1.2" />
          <path d="M24 17.5h2.5a3 3 0 0 1 0 6H24" fill="none" stroke="#FFE699" strokeWidth="1.8" />
          <path d="M14 12c0-1.6 1.5-2 1.5-3.2M19 12c0-1.6 1.5-2 1.5-3.2" stroke="#FFFBF4" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <circle cx="15" cy="17" r="1.5" fill="#FFFBF4" /><circle cx="19" cy="17" r="1.5" fill="#FFFBF4" />
        </>
      );
    case "olive":
      return (
        <>
          <circle cx="18" cy="20" r="11" fill="#FCE6EA" stroke="#E5B55C" strokeWidth="1.3" />
          <path d="M11 26c4-6 9-10 14-12" stroke="#2D6A57" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <ellipse cx="15" cy="18" rx="3.4" ry="1.8" transform="rotate(-35 15 18)" fill="#3C836B" />
          <ellipse cx="20" cy="21" rx="3.4" ry="1.8" transform="rotate(25 20 21)" fill="#3C836B" />
          <ellipse cx="21" cy="15" rx="3" ry="1.6" transform="rotate(-15 21 15)" fill="#4D9A7F" />
        </>
      );
    case "shepherd":
      return (
        <>
          <circle cx="18" cy="20" r="11" fill="#2A5F4E" stroke="#F2C97D" strokeWidth="1.3" />
          <path d="M15 28V15a4 4 0 0 1 8 0c0 1.8-1.4 3-2.8 3" fill="none" stroke="#FFE699" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="12" cy="14" r="1.5" fill="#FFFBF4" />
        </>
      );
    case "music":
      return (
        <>
          <circle cx="18" cy="20" r="11" fill="#8E2235" stroke="#FFE699" strokeWidth="1.3" />
          <path d="M15.5 23.5v-9l8-1.8v8.8" fill="none" stroke="#FFE699" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="13.8" cy="24" r="2.3" fill="#FFE699" />
          <circle cx="21.8" cy="22" r="2.3" fill="#FFE699" />
        </>
      );
    case "chalet":
      return (
        <>
          <polygon points="18,9.5 8.5,18.5 27.5,18.5" fill="#FFFBF4" stroke="#E5B55C" strokeWidth="1.1" />
          <rect x="11" y="18.5" width="14" height="10.5" rx="1.5" fill="#B82D40" />
          <rect x="14.5" y="21" width="7" height="5.5" rx="1" fill="#FFE699" />
          <line x1="18" y1="21" x2="18" y2="26.5" stroke="#8C4838" strokeWidth="1" />
        </>
      );
    case "moonstar":
      return (
        <>
          <circle cx="18" cy="20" r="11" fill="#17342B" stroke="#F2C97D" strokeWidth="1.3" />
          <path d="M19.5 12.5a7.5 7.5 0 1 0 5.5 12.5 6 6 0 1 1-5.5-12.5z" fill="#FFE699" />
          <circle cx="23.5" cy="15" r="1.6" fill="#FFFBF4" />
        </>
      );
    case "ribbon":
      return (
        <>
          <path d="M18 16c-5-5.5-10-3.5-9 1 1 3.8 5.5 3.8 9-1zm0 0c5-5.5 10-3.5 9 1-1 3.8-5.5 3.8-9-1z" fill="#D43548" stroke="#FFE699" strokeWidth="1" />
          <path d="M15.5 17.5l-4 11M20.5 17.5l4 11" stroke="#D43548" strokeWidth="3" strokeLinecap="round" />
          <circle cx="18" cy="16.5" r="3" fill="#FFE699" />
        </>
      );
    case "gift":
      return (
        <>
          <rect x="9.5" y="14" width="17" height="14.5" rx="2.2" fill="#B82D40" stroke="#FFE699" strokeWidth="1.1" />
          <rect x="8.5" y="12" width="19" height="4" rx="1.4" fill="#D43B4F" />
          <rect x="16.4" y="12" width="3.2" height="16.5" fill="#FFE699" />
          <rect x="9.5" y="19.5" width="17" height="2.8" fill="#FFE699" />
        </>
      );
    case "catstar":
      return (
        <>
          <circle cx="18" cy="20" r="11.5" fill="#FCE6EA" stroke="#E5B55C" strokeWidth="1.4" />
          <ellipse cx="18" cy="23.5" rx="6.2" ry="5.2" fill="#231D1F" />
          <path d="M13 20l1.4-4.5 3.2 2.8M23 20l-1.4-4.5-3.2 2.8" fill="#231D1F" />
          <path d="M13 17.5c2-4 6-4.5 9.5-2.5l-2.5 3.2H13z" fill="#C93345" />
          <circle cx="23.2" cy="16" r="1.7" fill="#FFFBF4" />
          <circle cx="16" cy="22.8" r="1" fill="#FFFBF4" /><circle cx="20" cy="22.8" r="1" fill="#FFFBF4" />
        </>
      );
    case "gingerbread":
      return (
        <>
          <circle cx="18" cy="13.5" r="4.5" fill="#B87643" stroke="#FFFBF4" strokeWidth="1" />
          <path d="M11 19.5h14M18 18v8M14 28.5l4-3.5 4 3.5" stroke="#B87643" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="16.5" cy="13" r=".9" fill="#FFFBF4" /><circle cx="19.5" cy="13" r=".9" fill="#FFFBF4" />
          <circle cx="18" cy="21" r="1.1" fill="#D43548" /><circle cx="18" cy="24" r="1.1" fill="#2D6A57" />
        </>
      );
    case "evecandle":
      return (
        <>
          <circle cx="18" cy="20" r="11.5" fill="#2B1E40" stroke="#FFE699" strokeWidth="1.4" />
          <circle cx="18" cy="14" r="6" fill="#FFE699" opacity=".32" />
          <rect x="15.2" y="18.5" width="5.6" height="9.5" rx="1.6" fill="#FFFBF4" stroke="#E5B55C" strokeWidth=".8" />
          <path d="M18 11c2.4 2.8 2 5.4 0 6.2-2-.8-2.4-3.4 0-6.2z" fill="#FFE699" />
        </>
      );
    case "bethlehem":
      return (
        <>
          <circle cx="18" cy="18" r="15" fill="#FFE699" opacity=".28" />
          <path d="M18 1.5l3 11.5 11.5 3L21 19l-3 15.5L15 19 3.5 16 15 13z" fill="#FFE699" stroke="#FFFBF4" strokeWidth=".9" />
          <path d="M18 8l2 7 7 2-7 2-2 7-2-7-7-2 7-2z" fill="#FFFBF4" />
        </>
      );
  }
}

/* ================= CÂY THÔNG MÙA VỌNG TƯƠNG TÁC ================= */
function AdventTreeSvg({
  currentDay,
  openedSet,
  glowDays,
  onSelectDay,
}: {
  currentDay: number;
  openedSet: Set<number>;
  glowDays: Set<number>;
  onSelectDay: (day: number) => void;
}) {
  const { tr } = useI18n();
  const starLit = openedSet.has(25);
  const lit = adventCandlesLit(currentDay);

  return (
    <div className="advent-tree-stage">
      <svg viewBox="0 0 320 264" className="advent-tree-svg" role="img" aria-label={tr("Cây thông Mùa Vọng", "Advent Christmas Tree")}>
        <defs>
          <radialGradient id="at-star" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#FFF7C8" stopOpacity=".9" />
            <stop offset=".45" stopColor="#FFE699" stopOpacity=".36" />
            <stop offset="1" stopColor="#FFE699" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="at-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#FFE699" stopOpacity=".85" />
            <stop offset="1" stopColor="#FFE699" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Bầu trời sao nhẹ phía sau cây thông */}
        {[[34, 28], [76, 46], [248, 38], [286, 62], [44, 112], [280, 128]].map(([x, y], i) => (
          <circle key={i} className="xmas-twinkle" style={{ animationDelay: `${i * 0.4}s` }} cx={x} cy={y} r={i % 2 ? 1.6 : 2.1} fill="#FFE699" opacity=".75" />
        ))}

        {/* Ánh hào quang Ngôi Sao Bê-lem khi mở ngày 25 */}
        {starLit && (
          <g className="advent-bethlehem-rays">
            <circle cx="160" cy="24" r="56" fill="url(#at-star)" />
            <line x1="160" y1="24" x2="160" y2="236" stroke="#FFE699" strokeWidth="1.2" opacity=".25" />
            <line x1="160" y1="24" x2="88" y2="96" stroke="#FFE699" strokeWidth="1" opacity=".22" />
            <line x1="160" y1="24" x2="232" y2="96" stroke="#FFE699" strokeWidth="1" opacity=".22" />
          </g>
        )}

        {/* Thân cây & đồi tuyết */}
        <ellipse cx="160" cy="248" rx="126" ry="15" fill="#F5E7D2" opacity=".16" />
        <rect x="148" y="220" width="24" height="28" rx="4" fill="#6E442A" />

        {/* 4 tầng tán thông cổ tích */}
        <polygon points="160,82 46,226 274,226" fill="#183F33" />
        <polygon points="160,64 68,186 252,186" fill="#205142" />
        <polygon points="160,46 92,144 228,144" fill="#296452" />
        <polygon points="160,28 118,98 202,98" fill="#347A64" />

        {/* Dây kim tuyến vàng uốn lượn */}
        <path
          d="M122 86Q160 100 198 86M98 130Q160 148 222 130M74 172Q160 194 246 172M54 214Q160 236 266 214"
          stroke="#F2C97D"
          strokeWidth="1.8"
          fill="none"
          opacity=".65"
        />

        {/* 25 vị trí món trang trí trên cây */}
        {ADVENT_DAYS.map((d) => {
          const opened = openedSet.has(d.day);
          const unlocked = isDayUnlocked(d.day, currentDay);
          const hasGlow = opened && glowDays.has(d.day);
          const isTopper = d.day === 25;
          const sz = isTopper ? 36 : 26;
          return (
            <g
              key={d.day}
              className={`at-slot ${opened ? "is-opened" : unlocked ? "is-ready" : "is-locked"}`}
              transform={`translate(${d.treePos.x}, ${d.treePos.y})`}
              role={opened || unlocked ? "button" : undefined}
              tabIndex={opened || unlocked ? 0 : undefined}
              aria-label={
                opened
                  ? tr(`Món trang trí ngày ${d.day} tháng 12 — đã mở`, `December ${d.day} ornament — opened`)
                  : unlocked
                    ? tr(`Ngày ${d.day} tháng 12 — sẵn sàng mở`, `December ${d.day} — ready to open`)
                    : undefined
              }
              onClick={() => { if (opened || unlocked) onSelectDay(d.day); }}
              onKeyDown={(e) => {
                if ((opened || unlocked) && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  onSelectDay(d.day);
                }
              }}
            >
              {(opened || unlocked) && <circle cx="0" cy="0" r={isTopper ? 21 : 16} fill="transparent" />}
              {hasGlow && <circle cx="0" cy="0" r={isTopper ? 24 : 16} fill="url(#at-halo)" />}
              {opened ? (
                <g transform={`translate(${-sz / 2}, ${-sz / 2})`}>
                  <AdventOrnamentSvg kind={d.ornament} size={sz} />
                </g>
              ) : unlocked ? (
                <>
                  <circle className="at-beacon" cx="0" cy="0" r={isTopper ? 11 : 7.5} fill="#FFE699" opacity=".32" />
                  <circle cx="0" cy="0" r={isTopper ? 6 : 4.2} fill="#FFE699" stroke="#B82D40" strokeWidth="1.2" />
                </>
              ) : (
                <circle cx="0" cy="0" r={isTopper ? 5 : 2.6} fill="#FFFBF4" opacity=".24" />
              )}
            </g>
          );
        })}
      </svg>
      <div className="advent-tree-candles">
        <AdventWreathSvg lit={lit} compact />
      </div>
    </div>
  );
}

/* ================= PHONG THƯ NIÊM SÁP ĐỎ (24 & 25/12) ================= */
function WaxSealLetter({ letter }: { letter: PersonalLetter }) {
  const { lang } = useI18n();
  const [unsealed, setUnsealed] = useState(false);

  useEffect(() => { setUnsealed(false); }, [letter.day]);

  const openSeal = () => {
    haptic("success");
    playChimeChord();
    setUnsealed(true);
  };

  if (!unsealed) {
    return (
      <button type="button" className={`wax-envelope ${letter.day === 25 ? "is-gold" : ""}`} onClick={openSeal}>
        <span className="wax-flap" aria-hidden="true" />
        <span className="wax-seal" aria-hidden="true">✦</span>
        <span className="wax-label">{lang === "en" ? letter.sealLabelEn : letter.sealLabelVi}</span>
      </button>
    );
  }

  const body = lang === "en" ? letter.bodyEn : letter.bodyVi;
  return (
    <div className="letter-paper">
      <span className="wax-sparks" aria-hidden="true">
        {[[-46, -24], [46, -22], [-56, 8], [56, 10], [-28, -36], [30, -34]].map(([sx, sy], i) => (
          <i key={i} style={{ "--sx": `${sx}px`, "--sy": `${sy}px` } as React.CSSProperties} />
        ))}
      </span>
      <div className="letter-title">{lang === "en" ? letter.titleEn : letter.titleVi}</div>
      {body.map((p, i) => <p key={i}>{p}</p>)}
      <div className="letter-sign">{lang === "en" ? letter.signOffEn : letter.signOffVi}</div>
    </div>
  );
}

/* ================= THẺ MÙA VỌNG GỌN TRÊN MÀN HÔM NAY ================= */
export function AdventCard({
  currentDay,
  daysLeft,
  openedDays,
  onOpen,
}: {
  currentDay: number;
  daysLeft: number;
  openedDays: number[];
  onOpen: (initialDay?: number) => void;
}) {
  const { tr, lang } = useI18n();
  const lit = adventCandlesLit(currentDay);
  const openedSet = useMemo(() => new Set(openedDays), [openedDays]);
  const todayItem = currentDay >= 1 ? getAdventDay(currentDay) : undefined;
  const todayOpened = currentDay >= 1 && openedSet.has(currentDay);
  const weekMeta = todayItem ? ADVENT_WEEKS[todayItem.week] : null;

  return (
    <div className={`card advent-card ${currentDay >= 1 && !todayOpened ? "has-gift" : ""}`}>
      <div className="advent-card-top">
        <span className="advent-chip" style={weekMeta ? { borderColor: `${weekMeta.color}88` } : undefined}>
          {weekMeta ? (lang === "en" ? weekMeta.en : weekMeta.vi) : tr("Đếm ngược Mùa Vọng", "Advent Countdown")}
        </span>
        <AdventWreathSvg lit={lit} compact />
      </div>

      {currentDay === 0 ? (
        <>
          <div className="h3">{tr(`Còn ${daysLeft} ngày đến 1/12 ✨`, `${daysLeft} day${daysLeft === 1 ? "" : "s"} until Dec 1 ✨`)}</div>
          <p className="small">
            {tr("25 câu Kinh Thánh Mùa Vọng, 25 món trang trí cây thông và thư Giáng Sinh đang chờ Kaylie.",
              "25 Advent verses, 25 tree ornaments, and Christmas letters are waiting for you, Kaylie.")}
          </p>
          <button type="button" className="pill sm advent-cta soft" onClick={() => { haptic(); onOpen(); }}>
            {tr("Xem trước cây thông", "Preview Advent tree")}
          </button>
        </>
      ) : !todayOpened ? (
        <>
          <div className="h3">{tr(`Cửa ngày ${currentDay}/12 đã mở khoá!`, `Day ${currentDay} door is ready!`)}</div>
          <p className="small">
            {currentDay >= 24
              ? tr("Hôm nay có lời chúc Giáng Sinh và một phong thư niêm sáp gửi riêng Kaylie ✨",
                "Today holds a Christmas blessing and a wax-sealed letter just for you ✨")
              : tr("Mở ô lịch hôm nay để nhận câu Kinh Thánh và treo món trang trí mới lên cây thông.",
                "Unwrap today's door for a Bible verse and a new ornament for your tree.")}
          </p>
          <button type="button" className="pill sm advent-cta" onClick={() => { haptic("medium"); playChimeChord(); onOpen(currentDay); }}>
            🎁 {tr(`Mở cửa ngày ${currentDay}`, `Open Day ${currentDay}`)}
          </button>
        </>
      ) : (
        <>
          <div className="h3">
            {tr("Cây thông Mùa Vọng", "Advent Storybook")} · {openedDays.length}/25
          </div>
          <p className="small">
            {todayItem
              ? `${lang === "en" ? todayItem.refEn : todayItem.refVi} — "${lang === "en" ? todayItem.verseEn : todayItem.verseVi}"`
              : tr("Chạm để ngắm các món trang trí trên cây thông.", "Tap to admire your decorated tree.")}
          </p>
          <button type="button" className="pill sm advent-cta soft" onClick={() => { haptic(); onOpen(); }}>
            🎄 {tr("Ngắm cây thông & 25 cửa", "View tree & 25 doors")}
          </button>
        </>
      )}
    </div>
  );
}

/* ================= BẢNG TRUYỆN MÙA VỌNG TOÀN MÀN HÌNH ================= */
export function AdventModal({
  open,
  initialDay,
  currentDay,
  openedDays,
  glowDays,
  isPreview = false,
  personalLetters,
  musicScope = "advent",
  onOpenDay,
  onClose,
  toast,
}: {
  open: boolean;
  initialDay: number | null;
  currentDay: number;
  openedDays: number[];
  glowDays: Set<number>;
  isPreview?: boolean;
  personalLetters?: Partial<Record<number, PersonalLetter>>;
  musicScope?: MusicScope;
  onOpenDay: (day: number) => void;
  onClose: () => void;
  toast: (m: string) => void;
}) {
  const { tr, lang } = useI18n();
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [view3D, setView3D] = useState(true);
  const music = useMusicBox();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const revealCloseRef = useRef<HTMLButtonElement>(null);
  const openedSet = useMemo(() => new Set(openedDays), [openedDays]);

  useEffect(() => {
    if (!open) {
      setSelectedDay(null);
      if (musicScope === "advent") musicBox.pause();
      return;
    }
    setSoundOn(getSoundEnabled());
    if (initialDay && isDayUnlocked(initialDay, currentDay)) {
      if (!openedSet.has(initialDay)) {
        onOpenDay(initialDay);
      }
      setSelectedDay(initialDay);
    }
  }, [open, initialDay]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    const prevActive = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => {
      if (selectedDay === null) closeBtnRef.current?.focus();
    });
    return () => {
      document.body.style.overflow = prevOverflow;
      prevActive?.focus?.();
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (open && selectedDay !== null) {
      requestAnimationFrame(() => revealCloseRef.current?.focus());
    }
  }, [open, selectedDay]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (selectedDay !== null) setSelectedDay(null);
        else onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, selectedDay, onClose]);

  if (!open) return null;

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    haptic("light");
    if (!next) musicBox.pause();
    else playChimeChord();
  };

  const toggleMusic = () => {
    haptic("light");
    const playing = musicBox.toggle();
    if (playing) setSoundOn(true);
  };

  const skipCarol = () => {
    haptic("light");
    const wasPlaying = musicBox.getSnapshot().playing;
    musicBox.nextCarol();
    if (wasPlaying) setSoundOn(true);
  };

  const handleDoorTap = (day: number) => {
    if (!isDayUnlocked(day, currentDay)) {
      haptic("light");
      toast(tr(`Ô ngày ${day}/12 sẽ mở đúng ngày nhé ✨`, `Day ${day} unlocks on Dec ${day} ✨`));
      return;
    }
    if (!openedSet.has(day)) {
      onOpenDay(day);
      haptic("success");
      playChimeChord();
    } else {
      haptic("light");
    }
    setSelectedDay(day);
  };

  const activeItem: AdventDay | undefined = selectedDay ? getAdventDay(selectedDay) : undefined;
  const activeLetter = selectedDay ? personalLetters?.[selectedDay] : undefined;
  const sortedOpened = [...openedSet].sort((a, b) => a - b);
  const activeIdx = selectedDay ? sortedOpened.indexOf(selectedDay) : -1;

  return (
    <div className="advent-modal" role="dialog" aria-modal="true" aria-label={tr("Lịch Mùa Vọng", "Advent Calendar")}>
      <div className="advent-modal-inner">
        <div className="advent-bar">
          <div>
            <div className="advent-bar-sub">{tr("25 ngày chờ đón Giáng Sinh", "25 days of Advent")}</div>
            <h2 className="advent-bar-title">{tr("Mùa Vọng cùng Niks", "Advent with Niks")}</h2>
          </div>
          <div className="advent-bar-actions">
            <button
              type="button"
              className="advent-ibtn"
              aria-pressed={soundOn}
              aria-label={soundOn ? tr("Tắt nhạc chuông", "Mute chimes") : tr("Bật nhạc chuông", "Enable chimes")}
              onClick={toggleSound}
            >
              {soundOn ? <G name="bell" size={18} /> : <G name="bellOff" size={18} />}
            </button>
            <button ref={closeBtnRef} type="button" className="advent-ibtn" aria-label={tr("Đóng", "Close")} onClick={onClose}>
              <G name="close" size={18} />
            </button>
          </div>
        </div>

        {isPreview && (
          <div className="advent-preview-pill" role="status">
            ✨ {tr("Chế độ xem trước — các ô bạn mở sẽ không ảnh hưởng dữ liệu tháng 12 thật.", "Preview mode — opened doors here won't affect real December data.")}
          </div>
        )}

        <div className="advent-tree-shell">
          <button
            type="button"
            className="advent-3d-toggle"
            onClick={() => { haptic("light"); setView3D((v) => !v); }}
            aria-label={view3D ? tr("Chuyển sang cây thông 2D", "Switch to 2D tree") : tr("Chuyển sang cây thông 3D", "Switch to 3D tree")}
          >
            {view3D ? "2D" : "3D ✨"}
          </button>
          {view3D ? (
            <AdventTree3D
              currentDay={currentDay}
              openedSet={openedSet}
              glowDays={glowDays}
              paused={selectedDay !== null}
              personalLetters={personalLetters}
              onSelectDay={handleDoorTap}
              footer={
                <div className="advent-tree-candles is-3d-candles">
                  <AdventWreathSvg lit={adventCandlesLit(currentDay)} compact />
                </div>
              }
              fallback={<AdventTreeSvg currentDay={currentDay} openedSet={openedSet} glowDays={glowDays} onSelectDay={handleDoorTap} />}
            />
          ) : (
            <AdventTreeSvg currentDay={currentDay} openedSet={openedSet} glowDays={glowDays} onSelectDay={handleDoorTap} />
          )}
        </div>

        {/* Hộp nhạc Giáng Sinh đa âm */}
        <div className={`music-strip ${music.playing ? "is-playing" : ""}`}>
          <button
            type="button"
            className="music-play"
            aria-pressed={music.playing}
            aria-label={music.playing ? tr("Tạm dừng hộp nhạc", "Pause music box") : tr("Phát hộp nhạc Giáng Sinh", "Play Christmas music box")}
            onClick={toggleMusic}
          >
            {music.playing ? <G name="pause" size={17} variant="solid" /> : <G name="play" size={17} variant="solid" />}
          </button>
          <div className="music-info">
            <span className="music-lbl">{music.playing ? tr("Đang phát hộp nhạc ♪", "Music box playing ♪") : tr("Hộp nhạc Giáng Sinh", "Christmas music box")}</span>
            <b className="music-title">{lang === "en" ? music.carol.titleEn : music.carol.titleVi}</b>
          </div>
          <button
            type="button"
            className="music-next"
            aria-label={tr("Chuyển bài tiếp theo", "Next carol")}
            onClick={skipCarol}
          >
            <G name="skipNext" size={17} variant="solid" />
          </button>
        </div>

        <div className="advent-meta-row">
          <span className="advent-count">{tr(`${openedDays.length}/25 món đã treo`, `${openedDays.length}/25 ornaments hung`)}</span>
          <span className="advent-hint">{tr("Đạt ≥80% routine → quầng sáng vàng ✨", "≥80% routine → golden halo ✨")}</span>
        </div>

        <div className="advent-grid">
          {ADVENT_DAYS.map((d) => {
            const unlocked = isDayUnlocked(d.day, currentDay);
            const opened = openedSet.has(d.day);
            const hasGlow = opened && glowDays.has(d.day);
            const is25 = d.day === 25;
            const hasLetter = Boolean(personalLetters?.[d.day]);
            const statusLabel = opened
              ? tr("đã mở", "opened")
              : unlocked
                ? tr("sẵn sàng mở", "ready to open")
                : tr("chưa mở khoá", "locked");
            return (
              <button
                key={d.day}
                type="button"
                className={`advent-door ${opened ? "is-opened" : unlocked ? "is-ready" : "is-locked"} ${is25 ? "is-day25" : ""} ${hasGlow ? "has-glow" : ""}`}
                onClick={() => handleDoorTap(d.day)}
                aria-label={`${tr(`Ngày ${d.day} tháng 12`, `December ${d.day}`)} — ${statusLabel}`}
              >
                {is25 ? (
                  <div className="door25-inner">
                    <div className="door25-orn">
                      {opened ? <AdventOrnamentSvg kind="bethlehem" size={40} /> : <span className="door25-star">⭐</span>}
                    </div>
                    <div className="door25-copy">
                      <b>{tr("Ngày 25 · Lễ Giáng Sinh", "Dec 25 · Christmas Day")}</b>
                      <small>{opened ? tr("Ngôi Sao Bê-lem & Thư riêng ✨", "Star of Bethlehem & Letter ✨") : unlocked ? tr("Chạm để mở quà Giáng Sinh!", "Tap to unwrap Christmas Day!") : tr("Mở vào ngày 25/12", "Unlocks Dec 25")}</small>
                    </div>
                  </div>
                ) : (
                  <>
                    <span className="door-num">{d.day}</span>
                    {opened ? (
                      <AdventOrnamentSvg kind={d.ornament} size={30} />
                    ) : unlocked ? (
                      <span className="door-ribbon">{hasLetter ? "💌" : "🎁"}</span>
                    ) : (
                      <span className="door-lock">✦</span>
                    )}
                    {hasGlow && <span className="door-glow-dot" aria-hidden="true" />}
                  </>
                )}
              </button>
            );
          })}
        </div>

        <p className="advent-tip">
          {tr("Mẹo nhỏ: chạm các bóng đèn nháy trên đầu màn hình để chơi giai điệu Silent Night, hoặc lắc điện thoại để xoay quả cầu tuyết ❄️",
            "Tip: tap the fairy bulbs at the top to chime Silent Night, or shake your iPhone to swirl the snowglobe ❄️")}
        </p>
      </div>

      {/* Thẻ đọc câu Kinh Thánh & phong thư niêm sáp */}
      {activeItem && (
        <div className="advent-reveal-wrap" onClick={() => setSelectedDay(null)}>
          <div
            className="advent-reveal"
            role="dialog"
            aria-modal="true"
            aria-label={tr(`Ngày ${activeItem.day} tháng 12`, `December ${activeItem.day}`)}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="reveal-top">
              <span className="reveal-badge">
                {tr(`Ngày ${activeItem.day}/12`, `Dec ${activeItem.day}`)} · {lang === "en" ? ADVENT_WEEKS[activeItem.week].en : ADVENT_WEEKS[activeItem.week].vi}
              </span>
              <button ref={revealCloseRef} type="button" className="advent-ibtn sm" aria-label={tr("Quay lại", "Back")} onClick={() => setSelectedDay(null)}>
                <G name="close" size={15} />
              </button>
            </div>

            <div className={`reveal-orn ${glowDays.has(activeItem.day) ? "has-glow" : ""}`}>
              <AdventOrnamentSvg kind={activeItem.ornament} size={72} />
            </div>

            <blockquote className="reveal-verse">
              “{lang === "en" ? activeItem.verseEn : activeItem.verseVi}”
            </blockquote>
            <div className="reveal-ref">— {lang === "en" ? activeItem.refEn : activeItem.refVi}</div>

            <p className="reveal-note">{lang === "en" ? activeItem.noteEn : activeItem.noteVi}</p>

            {glowDays.has(activeItem.day) && (
              <div className="reveal-glow-pill">✨ {tr("Hoàn thành ≥80% routine — món trang trí toả ánh vàng!", "≥80% routine completed — golden ornament glow!")}</div>
            )}

            {activeLetter && <WaxSealLetter letter={activeLetter} />}

            {sortedOpened.length > 1 && activeIdx >= 0 && (
              <div className="reveal-nav">
                <button
                  type="button"
                  disabled={activeIdx <= 0}
                  onClick={() => { haptic("light"); setSelectedDay(sortedOpened[activeIdx - 1]); }}
                >
                  <G name="arrowLeft" size={15} /> {activeIdx > 0 ? tr(`Ngày ${sortedOpened[activeIdx - 1]}`, `Day ${sortedOpened[activeIdx - 1]}`) : ""}
                </button>
                <button
                  type="button"
                  disabled={activeIdx >= sortedOpened.length - 1}
                  onClick={() => { haptic("light"); setSelectedDay(sortedOpened[activeIdx + 1]); }}
                >
                  {activeIdx < sortedOpened.length - 1 ? tr(`Ngày ${sortedOpened[activeIdx + 1]}`, `Day ${sortedOpened[activeIdx + 1]}`) : ""} <G name="arrow" size={15} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
