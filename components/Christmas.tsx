"use client";
/** Bộ hình minh hoạ Giáng sinh "Cozy Storybook Christmas": vòng thông đèn nháy (hộp nhạc Silent Night), tuyết rơi + quả cầu tuyết, quả châu tiến độ, làng tuyết tương tác & rừng thông 28 ngày. */
import React, { useEffect, useRef, useState } from "react";
import { haptic } from "@/lib/haptics";
import { nextMelodyIndex, playSilentNightNote } from "@/lib/chimes";
import { useI18n } from "@/lib/i18n";
import { Cat } from "./Mascot";

/** Vòng thông xanh & dây đèn nháy ấm áp ở đỉnh màn hình (chạm từng bóng đèn sẽ đung đưa & vang nốt Silent Night) */
export function GarlandCanopy({ burst = 0 }: { burst?: number }) {
  const { tr } = useI18n();
  const bulbs: { x: number; y: number; tone: "amber" | "ruby"; delay: string; dur: string }[] = [
    { x: 42, y: 34, tone: "amber", delay: "0s", dur: "3.6s" },
    { x: 102, y: 31, tone: "ruby", delay: "0.9s", dur: "4.4s" },
    { x: 162, y: 33, tone: "amber", delay: "1.6s", dur: "3.9s" },
    { x: 228, y: 33, tone: "amber", delay: "0.4s", dur: "4.8s" },
    { x: 288, y: 31, tone: "ruby", delay: "1.3s", dur: "4.1s" },
    { x: 348, y: 34, tone: "amber", delay: "2.1s", dur: "3.5s" },
  ];
  const [swayAt, setSwayAt] = useState<Record<number, number>>({});
  const noteIdx = useRef(0);
  const timers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    const map = timers.current;
    return () => { Object.values(map).forEach(clearTimeout); };
  }, []);

  const tapBulb = (i: number) => {
    haptic("light");
    playSilentNightNote(noteIdx.current);
    noteIdx.current = nextMelodyIndex(noteIdx.current);
    setSwayAt((prev) => ({ ...prev, [i]: Date.now() }));
    if (timers.current[i]) clearTimeout(timers.current[i]);
    timers.current[i] = setTimeout(() => {
      setSwayAt((prev) => {
        const next = { ...prev };
        delete next[i];
        return next;
      });
    }, 950);
  };

  return (
    <div className={`xmas-garland ${burst ? "is-burst" : ""}`}>
      <svg viewBox="0 0 390 66" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="xg-amb" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#FFE699" stopOpacity=".95" />
            <stop offset=".48" stopColor="#FFD166" stopOpacity=".36" />
            <stop offset="1" stopColor="#FFD166" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="xg-rub" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#FF7486" stopOpacity=".9" />
            <stop offset=".48" stopColor="#E0485A" stopOpacity=".32" />
            <stop offset="1" stopColor="#E0485A" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="xg-wash" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFD97D" stopOpacity=".24" />
            <stop offset="1" stopColor="#FFD97D" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x="0" y="18" width="390" height="48" fill="url(#xg-wash)" />
        <path d="M-8 16Q52 34 126 20Q195 32 264 20Q338 34 398 16V0H-8Z" fill="#1B4336" className="xg-back" />
        <path d="M-8 11Q60 28 130 15Q195 26 260 15Q330 28 398 11V0H-8Z" fill="#245646" className="xg-front" />
        <path d="M-4 19Q52 37 126 23Q195 35 264 23Q338 37 394 19" stroke="#133127" strokeWidth="4" strokeDasharray="5 4" fill="none" strokeLinecap="round" />
        {/* Quả tầm gửi chỉ nằm ở mép dưới vòng thông, không đè giờ/pin */}
        <circle cx="74" cy="23" r="3" fill="#D43548" /><circle cx="80" cy="25" r="2.4" fill="#E85364" />
        <circle cx="195" cy="27" r="3" fill="#D43548" /><circle cx="201" cy="25" r="2.4" fill="#E85364" />
        <circle cx="314" cy="23" r="3" fill="#D43548" /><circle cx="308" cy="25" r="2.4" fill="#E85364" />
        <path d="M-4 22Q52 44 126 26Q195 42 264 26Q338 44 394 22" stroke="#6E522B" strokeWidth="1.3" fill="none" opacity=".7" />
        {bulbs.map((b, i) => (
          <g
            key={swayAt[i] ? `${i}-${swayAt[i]}` : i}
            className={`xmas-bulb ${swayAt[i] ? "sway" : ""}`}
            style={{ ["--d" as any]: b.delay, ["--dur" as any]: b.dur }}
          >
            <circle className="xmas-halo" cx={b.x} cy={b.y} r={b.tone === "amber" ? 20 : 17} fill={b.tone === "amber" ? "url(#xg-amb)" : "url(#xg-rub)"} />
            <circle cx={b.x} cy={b.y} r={b.tone === "amber" ? 4.2 : 3.8} fill={b.tone === "amber" ? "#FFF4C2" : "#FF8796"} />
          </g>
        ))}
      </svg>
      {bulbs.map((b, i) => (
        <button
          key={i}
          type="button"
          className="xmas-bulb-hit"
          style={{ left: `${(b.x / 390) * 100}%` }}
          aria-label={tr(`Chạm bóng đèn nhạc ${i + 1}`, `Chime bulb ${i + 1}`)}
          onClick={() => tapBulb(i)}
        />
      ))}
    </div>
  );
}

/** Tuyết rơi 2 lớp chiều sâu + bụi sao vàng nhẹ nhàng + đợt xoáy tuyết khi lắc quả cầu tuyết */
const FLAKES = Array.from({ length: 26 }, (_, i) => ({
  left: `${(i * 37 + 7) % 98}%`,
  size: i % 5 === 0 ? 7 : i % 3 === 0 ? 5 : 3.5,
  dur: `${9 + (i % 7) * 1.8}s`,
  delay: `${-((i * 1.7) % 14)}s`,
  drift: `${(i % 2 === 0 ? 1 : -1) * (14 + (i % 4) * 8)}px`,
  kind: i % 6 === 0 ? "star" : i % 3 === 0 ? "far" : "near",
}));

const FLURRY = Array.from({ length: 24 }, (_, i) => ({
  left: `${(i * 41 + 4) % 96}%`,
  top: `${(i * 23 + 6) % 72}%`,
  size: i % 4 === 0 ? 9 : i % 2 === 0 ? 6 : 4.5,
  dx: `${(i % 2 === 0 ? 1 : -1) * (42 + (i % 5) * 18)}px`,
  dy: `${120 + (i % 4) * 55}px`,
  delay: `${(i % 8) * 0.08}s`,
  kind: i % 3 === 0 ? "star" : "snow",
}));

export function Snowfall({ burst = 0 }: { burst?: number }) {
  return (
    <>
      <div className="xmas-snow" aria-hidden="true">
        {FLAKES.map((f, i) => (
          <i
            key={i}
            className={`flake f-${f.kind}`}
            style={{
              left: f.left,
              ["--sz" as any]: `${f.size}px`,
              ["--dur" as any]: f.dur,
              ["--del" as any]: f.delay,
              ["--dx" as any]: f.drift,
            }}
          />
        ))}
      </div>
      {burst > 0 && (
        <div className="xmas-flurry" key={burst} aria-hidden="true">
          {FLURRY.map((f, i) => (
            <i
              key={i}
              className={`flurry-flake ff-${f.kind}`}
              style={{
                left: f.left,
                top: f.top,
                ["--sz" as any]: `${f.size}px`,
                ["--fdx" as any]: f.dx,
                ["--fdy" as any]: f.dy,
                ["--fdel" as any]: f.delay,
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}

/** Biểu tượng mèo ngủ trên trăng đội nón Noel (dùng offline, không cần PNG mới) */
export function HolidayLogo({ size = 44 }: { size?: number }) {
  return (
    <svg className="logo xmas-logo" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#224E41" />
      <rect x="3" y="3" width="58" height="58" rx="13" fill="none" stroke="#F2C97D" strokeWidth="1.6" opacity=".65" />
      <path d="M16 40a20 20 0 0 0 34 6 16 16 0 0 1-34-6z" fill="#FFE699" />
      <ellipse cx="32" cy="36" rx="12" ry="9" fill="#1F1B1D" />
      <circle cx="28" cy="27" r="7.5" fill="#1F1B1D" />
      <path d="M22 22l2-7 5 5M33 22l-1-7-5 5" fill="#1F1B1D" />
      <path d="M23 20c3-7 10-8 16-3l-5 4H23z" fill="#C93345" />
      <circle cx="40" cy="18" r="2.8" fill="#FFFBF4" />
      <path d="M49 12l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" fill="#FFE699" />
    </svg>
  );
}

/**
 * Trang trí cho thẻ Hero Giáng sinh:
 * - Tuyết phủ mép trên-trái (sạch phía trên chip chu kỳ)
 * - Quả châu vàng đung đưa ở góc trên-phải hiển thị vòng tròn tiến độ
 * - Cây thông thắp đèn + hộp quà lệch xuống dưới-trái quả châu, không chồng chéo và nằm gọn trong khung vàng
 */
export function HeroChristmasArt({ value }: { value: number }) {
  const clamped = Math.min(1, Math.max(0, value));
  const r = 16;
  const c = 2 * Math.PI * r;
  const pct = Math.round(clamped * 100);
  return (
    <>
      <svg className="xmas-snowcap" viewBox="0 0 132 20" aria-hidden="true">
        <path d="M0 14Q26 19 52 12Q78 17 104 9Q118 12 130 0H0Z" fill="#FFFBF4" opacity=".94" />
      </svg>

      <div className="xmas-bauble" aria-hidden="true">
        <svg width="56" height="72" viewBox="0 0 56 72">
          <defs>
            <radialGradient id="xb-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#FFE699" stopOpacity=".4" />
              <stop offset="1" stopColor="#FFE699" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="28" cy="44" r="28" fill="url(#xb-glow)" />
          <line x1="28" y1="0" x2="28" y2="18" stroke="#F2C97D" strokeWidth="1.8" />
          <rect x="22" y="17" width="12" height="6" rx="2" fill="#F2C97D" />
          <circle cx="28" cy="44" r="21" fill="#6E1826" stroke="#F2C97D" strokeWidth="1.5" />
          <circle cx="28" cy="44" r={r} fill="none" stroke="#FFF7E6" strokeWidth="3.5" opacity=".25" />
          <circle
            cx="28"
            cy="44"
            r={r}
            fill="none"
            stroke="#FFE699"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={`${(c * clamped).toFixed(1)} ${c.toFixed(1)}`}
            transform="rotate(-90 28 44)"
            style={{ transition: "stroke-dasharray .8s cubic-bezier(.3,.9,.3,1)" }}
          />
          <text x="28" y="48" textAnchor="middle" fill="#FFE699" fontFamily="'Quicksand Variable', Quicksand, sans-serif" fontWeight="700" fontSize="11.5">
            {pct}%
          </text>
        </svg>
      </div>

      <svg className="xmas-hero-tree" viewBox="0 0 124 108" aria-hidden="true">
        <defs>
          <radialGradient id="xt-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#FFE699" stopOpacity=".52" />
            <stop offset="1" stopColor="#FFE699" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="44" cy="64" r="46" fill="url(#xt-glow)" />
        <rect x="40" y="92" width="8" height="12" rx="2" fill="#5A3724" />
        <polygon points="44,36 16,94 72,94" fill="#1F4A3C" />
        <polygon points="44,26 23,72 65,72" fill="#2A5F4E" />
        <polygon points="44,18 30,51 58,51" fill="#377763" />
        <path d="M31 46Q44 53 57 46M25 66Q44 74 63 66M19 86Q44 95 69 86" stroke="#F2C97D" strokeWidth="1.6" fill="none" opacity=".92" />
        <circle className="xmas-twinkle" cx="37" cy="43" r="2.6" fill="#FFF2C2" />
        <circle className="xmas-twinkle" style={{ animationDelay: ".5s" }} cx="52" cy="59" r="2.8" fill="#FF6B7D" />
        <circle className="xmas-twinkle" style={{ animationDelay: "1s" }} cx="33" cy="71" r="2.8" fill="#FFE699" />
        <circle className="xmas-twinkle" style={{ animationDelay: "1.4s" }} cx="55" cy="81" r="2.8" fill="#FFE699" />
        <circle className="xmas-twinkle" style={{ animationDelay: ".8s" }} cx="27" cy="87" r="2.6" fill="#FF6B7D" />
        <path className="xmas-twinkle" d="M44 6l2.1 5.2 5.4.6-4.1 3.7 1.2 5.4-4.6-2.9-4.6 2.9 1.2-5.4-4.1-3.7 5.4-.6z" fill="#FFE699" />
        {/* Hộp quà đặt gọn cạnh gốc cây, nằm bên trong đường viền vàng */}
        <rect x="78" y="88" width="20" height="16" rx="3" fill="#F2C97D" />
        <rect x="86" y="88" width="4" height="16" fill="#B82D40" />
        <rect x="78" y="94" width="20" height="3.5" fill="#B82D40" />
        <rect x="102" y="92" width="16" height="12" rx="2.5" fill="#FFFBF4" />
        <rect x="108" y="92" width="3.5" height="12" fill="#2A5F4E" />
      </svg>
    </>
  );
}

/** Nơ ruy-băng cho 2 thẻ quà mini ở màn Hôm nay */
export function GiftRibbon({ color }: { color: "pine" | "berry" }) {
  const col = color === "pine" ? "#2F5D4E" : "#B82D40";
  return (
    <>
      <span className="xmas-rib-bar" style={{ background: col }} aria-hidden="true" />
      <svg className="xmas-bow" width="24" height="20" viewBox="0 0 26 22" aria-hidden="true">
        <path d="M13 10C7 4 2 6 3 11c1 4 6 4 10-1zM13 10c6-6 11-4 10 1-1 4-6 4-10-1z" fill={col} />
        <path d="M11 11l-4 9M15 11l4 9" stroke={col} strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="13" cy="10" r="2.8" fill="#FFE699" />
      </svg>
    </>
  );
}

/** Làng Giáng sinh phủ tuyết cho Hành trình Lịch trình: nhà ấm đèn vàng, chạm ngôi nhà để thổi thêm khói ống khói & sáng đèn */
export function ChristmasVillageArt({ tone }: { tone: "am" | "pm" }) {
  const { tr } = useI18n();
  const am = tone === "am";
  const [cabinBurst, setCabinBurst] = useState(0);
  useEffect(() => {
    if (!cabinBurst) return;
    const t = setTimeout(() => setCabinBurst(0), 2200);
    return () => clearTimeout(t);
  }, [cabinBurst]);
  const tapCabin = () => {
    haptic("light");
    setCabinBurst(Date.now());
  };
  return (
    <svg className={`scene-art xmas-village ${cabinBurst ? "cabin-burst" : ""}`} viewBox="0 0 354 196" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`xv-sky-${tone}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={am ? "#2D5B53" : "#142B26"} />
          <stop offset=".55" stopColor={am ? "#528379" : "#244B41"} />
          <stop offset="1" stopColor={am ? "#8FB4A8" : "#457364"} />
        </linearGradient>
        <radialGradient id="xv-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#FFE699" stopOpacity=".55" />
          <stop offset="1" stopColor="#FFE699" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="xv-win" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#FFE082" stopOpacity=".52" />
          <stop offset="1" stopColor="#FFE082" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="354" height="196" fill={`url(#xv-sky-${tone})`} />
      <circle cx="304" cy="34" r="30" fill="url(#xv-glow)" />
      {am ? (
        <circle cx="304" cy="34" r="16" fill="#FCE3A6" />
      ) : (
        <path d="M302 18a16 16 0 1 0 12 26 13 13 0 1 1-12-26z" fill="#FFE699" />
      )}
      {[[44, 22], [112, 18], [152, 30], [244, 20]].map(([x, y], k) => (
        <circle key={k} className="twinkle" style={{ animationDelay: `${k * 0.45}s` }} cx={x} cy={y} r={k % 2 ? 1.8 : 2.1} fill="#FFE699" />
      ))}
      {/* Núi tuyết dạt sang hai bên để mái nhà nổi bật trên nền trời đêm */}
      <polygon points="-36,136 18,68 72,136" fill={am ? "#467669" : "#315A4E"} />
      <polygon points="18,68 4,86 18,83 32,86" fill="#FBF4E8" opacity=".84" />
      <polygon points="274,138 330,68 386,138" fill={am ? "#3D6A5E" : "#2A4F44"} />
      <polygon points="330,68 317,85 330,82 343,85" fill="#FBF4E8" opacity=".8" />
      {/* Đồi tuyết */}
      <ellipse cx="86" cy="196" rx="176" ry="78" fill="#FBF4E8" />
      <ellipse cx="290" cy="200" rx="164" ry="80" fill="#EFE4D2" />
      {/* Ngôi nhà nhỏ sáng đèn + khói bay (chạm để thổi thêm khói ấm) */}
      <g
        className="cabin-hit"
        role="button"
        tabIndex={0}
        aria-label={tr("Ngôi nhà tuyết ấm áp", "Cozy winter cabin")}
        onClick={tapCabin}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tapCabin(); } }}
      >
        <circle className="xmas-win-glow" cx="80" cy="100" r={cabinBurst ? 44 : 34} fill="url(#xv-win)" />
        <rect x="64" y="64" width="9" height="18" rx="2" fill="#7D4A3A" />
        <circle className="xmas-smoke s1" cx="70" cy="54" r="4.5" fill="#FFFBF4" />
        <circle className="xmas-smoke s2" cx="75" cy="44" r="5.5" fill="#FFFBF4" />
        <circle className="xmas-smoke s3" cx="81" cy="35" r="4" fill="#FFFBF4" />
        {!!cabinBurst && (
          <g key={cabinBurst} className="cabin-puff">
            <circle cx="69" cy="55" r="6" fill="#FFFBF4" />
            <circle cx="77" cy="45" r="7.5" fill="#FFE699" />
            <circle cx="85" cy="34" r="5.5" fill="#FFFBF4" />
          </g>
        )}
        <rect x="52" y="80" width="54" height="36" rx="4" fill="#9E3440" />
        <polygon points="44,82 79,56 114,82" fill="#FFFBF4" />
        <polygon points="48,82 79,60 110,82" fill="#245646" />
        <rect className="xmas-win-glow" x="60" y="90" width="13" height="13" rx="2" fill="#FFE28A" />
        <rect className="xmas-win-glow" x="85" y="90" width="13" height="13" rx="2" fill="#FFE28A" />
        <line x1="66.5" y1="90" x2="66.5" y2="103" stroke="#7D4A3A" strokeWidth="1.3" />
        <line x1="60" y1="96.5" x2="73" y2="96.5" stroke="#7D4A3A" strokeWidth="1.3" />
      </g>
      {/* Cây thông lớn giữa làng */}
      <circle cx="192" cy="78" r="44" fill="url(#xv-glow)" />
      <polygon points="192,40 156,118 228,118" fill="#1B4437" />
      <polygon points="192,30 164,92 220,92" fill="#265B4B" />
      <polygon points="192,22 174,66 210,66" fill="#33735F" />
      <path d="M175 61Q192 70 209 61M167 86Q192 97 217 86M160 110Q192 121 224 110" stroke="#FFE699" strokeWidth="1.9" fill="none" />
      <circle className="xmas-twinkle" cx="183" cy="57" r="2.8" fill="#FF6B7D" />
      <circle className="xmas-twinkle" style={{ animationDelay: ".6s" }} cx="201" cy="76" r="3.2" fill="#FFE699" />
      <circle className="xmas-twinkle" style={{ animationDelay: "1.1s" }} cx="177" cy="98" r="3.2" fill="#FF6B7D" />
      <circle className="xmas-twinkle" style={{ animationDelay: "1.5s" }} cx="207" cy="104" r="3" fill="#FFE699" />
      <path className="xmas-twinkle" d="M192 10l2.4 5.8 6 .7-4.5 4.1 1.3 6-5.2-3.1-5.2 3.1 1.3-6-4.5-4.1 6-.7z" fill="#FFE699" />
      {/* Rừng thông bên phải */}
      <polygon points="282,58 262,118 302,118" fill="#204A3D" />
      <polygon points="282,48 268,88 296,88" fill="#2F6A58" />
      <circle className="xmas-twinkle" style={{ animationDelay: ".4s" }} cx="278" cy="78" r="2.6" fill="#FFE699" />
      <circle className="xmas-twinkle" style={{ animationDelay: "1.2s" }} cx="290" cy="96" r="2.6" fill="#FF6B7D" />
      {/* Bông tuyết rơi trong khung cảnh */}
      {[[30, 52], [136, 44], [246, 48], [332, 64]].map(([x, y], k) => (
        <circle key={k} className="twinkle" style={{ animationDelay: `${k * 0.6}s` }} cx={x} cy={y} r="2.5" fill="#FFFFFF" opacity=".88" />
      ))}
    </svg>
  );
}

/** Hộp quà đích ở cuối đường hành trình Lịch trình */
export function GiftFinishIcon({ open }: { open: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
      {open ? (
        <>
          <rect x="4" y="9" width="12" height="8" rx="2" fill="#B82D40" />
          <rect x="9" y="9" width="2.2" height="8" fill="#FFE699" />
          <path d="M10 1.5l1.3 3.2 3.2 1.3-3.2 1.3L10 10.5 8.7 7.3 5.5 6l3.2-1.3z" fill="#FFE699" />
        </>
      ) : (
        <>
          <rect x="3.5" y="7" width="13" height="10" rx="2" fill="#B82D40" />
          <rect x="2.5" y="5" width="15" height="3.2" rx="1.4" fill="#D43B4F" />
          <rect x="9" y="5" width="2.2" height="12" fill="#FFE699" />
          <rect x="3.5" y="10.8" width="13" height="2.2" fill="#FFE699" />
          <path d="M10 5C7.5 2 5 3 5.5 4.8 6 6 8.5 5.5 10 5zm0 0c2.5-3 5-2 4.5-.2C14 6 11.5 5.5 10 5z" fill="#FFE699" />
        </>
      )}
    </svg>
  );
}

/** Nền núi tuyết Chalet thay nền picnic ở tab Tiến độ */
export function ChaletBackdrop() {
  return (
    <div className="xmas-chalet" aria-hidden="true">
      <svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMin slice">
        <defs>
          <linearGradient id="xc-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1A3A31" />
            <stop offset=".38" stopColor="#376255" />
            <stop offset=".72" stopColor="#DFBEA8" />
            <stop offset="1" stopColor="#F6E4D1" />
          </linearGradient>
          <radialGradient id="xc-glow" cx="82%" cy="22%" r="48%">
            <stop offset="0" stopColor="#FFE699" stopOpacity=".42" />
            <stop offset="1" stopColor="#FFE699" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="390" height="844" fill="url(#xc-sky)" />
        <rect width="390" height="460" fill="url(#xc-glow)" />
        <polygon points="-20,380 116,208 252,380" fill="#23483D" opacity=".48" />
        <polygon points="154,390 310,196 420,390" fill="#1C3A31" opacity=".48" />
      </svg>
    </div>
  );
}

/** Avatar mèo đội nón Noel căn giữa chuẩn trong khung tròn vàng cho thẻ Điểm thói quen & đường hành trình */
export function HolidayCatAvatar({
  size = 84,
  className = "score-cat xmas-score-cat",
  style,
}: {
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg className={className} style={style} width={size} height={size} viewBox="0 0 80 80" aria-hidden="true">
      <circle cx="40" cy="40" r="37" fill="#FCE6EA" stroke="#E5B55C" strokeWidth="2.8" />
      <ellipse cx="40" cy="51" rx="18" ry="15" fill="#1F1B1D" />
      <path d="M26 42l3-13 9 8M54 42l-3-13-9 8" fill="#1F1B1D" />
      <path d="M25 36C30 22 42 18 55 24l-7 12H25z" fill="#B82D40" />
      <rect x="23" y="33" width="33" height="6" rx="3" fill="#FFFBF4" />
      <circle cx="57" cy="27" r="4.5" fill="#FFFBF4" />
      <path d="M32 49q3-3.5 6 0M42 49q3-3.5 6 0" stroke="#FFFBF4" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M37 55q3 3 6 0" stroke="#F4A7B4" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Cây thông Giáng sinh mini cho Rừng thông 28 ngày (thay SkinGarden) */
export function ChristmasTreeSvg({ kind, tall }: { kind: "bloom" | "bud" | "sprout" | "none" | "future" | "seed"; tall: boolean }) {
  if (kind === "future") {
    return (
      <svg viewBox="0 0 40 52" aria-hidden="true">
        <ellipse cx="20" cy="47" rx="12" ry="3.5" fill="#DDD1BC" opacity=".55" />
      </svg>
    );
  }
  if (kind === "none") {
    return (
      <svg viewBox="0 0 40 52" aria-hidden="true">
        <ellipse cx="20" cy="47" rx="12" ry="3.8" fill="#D5C6AE" />
      </svg>
    );
  }
  if (kind === "seed") {
    return (
      <svg viewBox="0 0 40 52" aria-hidden="true">
        <ellipse cx="20" cy="47" rx="12" ry="3.8" fill="#D5C6AE" />
        <circle cx="20" cy="36" r="5" fill="none" stroke="#B82D40" strokeWidth="1.5" strokeDasharray="2 2" />
      </svg>
    );
  }
  if (kind === "sprout") {
    return (
      <svg viewBox="0 0 40 52" aria-hidden="true">
        <ellipse cx="20" cy="47" rx="12" ry="3.8" fill="#C9B99B" />
        <g className="plant">
          <rect x="18" y="39" width="4" height="8" rx="1" fill="#7A5236" />
          <polygon points={tall ? "20,17 10,41 30,41" : "20,22 10,41 30,41"} fill="#4F806E" />
          {/* Chỏm tuyết xanh băng có viền mảnh để nổi bật trên nền sáng */}
          <polygon points={tall ? "20,17 15,27 25,27" : "20,22 15.5,31 24.5,31"} fill="#E4F1F5" stroke="#8FB0B8" strokeWidth=".9" />
        </g>
      </svg>
    );
  }
  if (kind === "bud") {
    return (
      <svg viewBox="0 0 40 52" aria-hidden="true">
        <ellipse cx="20" cy="47" rx="12" ry="3.8" fill="#C9B99B" />
        <g className="plant">
          <rect x="18" y="40" width="4" height="7" rx="1" fill="#7A5236" />
          <polygon points="20,16 8,41 32,41" fill="#2B6352" />
          <polygon points={tall ? "20,11 11,31 29,31" : "20,14 11,31 29,31"} fill="#3B7D68" />
          <circle cx="17" cy="33" r="2.1" fill="#E0485A" />
          <circle cx="24" cy="25" r="2.1" fill="#FFE699" />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 52" aria-hidden="true">
      <ellipse cx="20" cy="47" rx="13" ry="3.8" fill="#C9B99B" />
      <g className="plant">
        <rect x="17.8" y="40" width="4.4" height="7" rx="1" fill="#6E442A" />
        <polygon points="20,13 6,41 34,41" fill="#1E4D3E" />
        <polygon points={tall ? "20,8 10,30 30,30" : "20,11 10,30 30,30"} fill="#2A6653" />
        <circle cx="16" cy="34" r="2.2" fill="#FFE699" />
        <circle cx="24" cy="31" r="2.2" fill="#FF6B7D" />
        <circle cx="20" cy="22" r="2" fill="#FFE699" />
        <path className="sparkle" d={tall ? "M20 1l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z" : "M20 4l1.3 3.1 3.1 1.3-3.1 1.3-1.3 3.1-1.3-3.1-3.1-1.3 3.1-1.3z"} fill="#F2B84B" />
      </g>
    </svg>
  );
}

/** Ăn mừng hoàn thành routine mùa Giáng sinh: bông tuyết, sao vàng & mèo đội nón Noel */
export function ChristmasParty({ seed }: { seed: number }) {
  return (
    <div className="party xmas-party" key={seed} aria-hidden="true">
      {Array.from({ length: 26 }, (_, i) => (
        <i key={i} className={`xp-${i % 4}`} style={{ ["--i" as any]: i, ["--x" as any]: `${(i * 37 + 5) % 98}%` }} />
      ))}
      <div className="party-cat"><Cat mood="cheer" size={150} festive /></div>
    </div>
  );
}
