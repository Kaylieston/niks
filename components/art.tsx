import React from "react";
import { GROUP_ICON } from "@/lib/defaults";
import { MOOD_BY_KEY } from "@/lib/moods";
import { SKIN_BY_KEY } from "@/lib/skin";
import { HAIRLINE_ICONS, Icon, type IconName, type IconProps, type IconVariant } from "./icons";

const INK = "#2D3A47";

/** Kiểu bao bì + màu cho từng loại sản phẩm, theo nhóm trong lib/defaults.ts */
const LOOK: Record<string, { kind: Kind; col: string; bg: string }> = {
  micellar: { kind: "bottle", col: "#C9D3DD", bg: "#E5EAF0" },
  cleanser: { kind: "pump", col: "#A9B7C6", bg: "#E5EAF0" },
  exfoliant: { kind: "tube", col: "#BCC7A2", bg: "#E9EDDC" },
  toner: { kind: "bottle", col: "#F7C8D3", bg: "#FCE6EB" },
  balm: { kind: "dropper", col: "#E8B7A0", bg: "#FCE6EB" },
  serum: { kind: "dropper", col: "#CBD3A8", bg: "#E9EDDC" },
  cream: { kind: "jar", col: "#FFF0CF", bg: "#F8EBD2" },
  mask: { kind: "sachet", col: "#BCC7A2", bg: "#E9EDDC" },
  sun: { kind: "tube", col: "#FCE3A6", bg: "#F8EBD2" },
  water: { kind: "pump", col: "#A9B7C6", bg: "#E5EAF0" },
  flower: { kind: "jar", col: "#F7C8D3", bg: "#FCE6EB" },
};
type Kind = "pump" | "bottle" | "dropper" | "jar" | "tube" | "sachet";

export function productLook(group?: string) {
  return LOOK[(group && GROUP_ICON[group]) || "flower"] ?? LOOK.flower;
}

function Face({ y }: { y: number }) {
  return (
    <>
      <circle cx="27" cy={y} r="1.8" fill={INK} />
      <circle cx="37" cy={y} r="1.8" fill={INK} />
      <path d={`M29.5 ${y + 4}q2.5 2.2 5 0`} stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </>
  );
}
const Label = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) =>
  <rect x={x} y={y} width={w} height={h} rx="6" fill="#FFF7E6" opacity=".85" />;
const Shine = ({ x, y, h }: { x: number; y: number; h: number }) =>
  <rect x={x} y={y} width="4" height={h} rx="2" fill="#fff" opacity=".55" />;

/** Hình minh hoạ sản phẩm (chai, tuýp, hũ…) có mặt cười nhỏ */
export function ProductArt({ group, size = 48, className }: { group?: string; size?: number; className?: string }) {
  const { kind, col } = productLook(group);
  let body: React.ReactNode;
  switch (kind) {
    case "pump":
      body = <><rect x="27" y="6" width="18" height="6" rx="3" fill={INK} /><rect x="40" y="6" width="12" height="4" rx="2" fill={INK} /><rect x="28" y="12" width="8" height="14" rx="2" fill={INK} /><rect x="14" y="26" width="36" height="58" rx="12" fill={col} /><Label x={19} y={44} w={26} h={24} /><Face y={53} /><Shine x={19} y={32} h={10} /></>;
      break;
    case "bottle":
      body = <><rect x="24" y="4" width="16" height="16" rx="4" fill={INK} /><path d="M22 20h20v6c6 3 9 8 9 14v38a6 6 0 0 1-6 6H19a6 6 0 0 1-6-6V40c0-6 3-11 9-14z" fill={col} /><Label x={18} y={46} w={28} h={24} /><Face y={55} /><Shine x={18} y={32} h={10} /></>;
      break;
    case "dropper":
      body = <><path d="M26 8a6 6 0 0 1 12 0v16H26z" fill="#B46A72" /><rect x="22" y="22" width="20" height="10" rx="3" fill={INK} /><rect x="14" y="32" width="36" height="52" rx="10" fill={col} /><Label x={19} y={48} w={26} h={24} /><Face y={57} /><Shine x={19} y={38} h={10} /></>;
      break;
    case "jar":
      body = <><rect x="8" y="34" width="48" height="12" rx="5" fill={INK} /><rect x="10" y="44" width="44" height="40" rx="12" fill={col} /><Label x={17} y={52} w={30} h={24} /><Face y={61} /><Shine x={15} y={50} h={10} /></>;
      break;
    case "tube":
      body = <><path d="M14 8h36l-3 58H17z" fill={col} /><rect x="14" y="4" width="36" height="7" rx="2" fill={col} opacity=".7" /><rect x="21" y="66" width="22" height="18" rx="5" fill={INK} /><Label x={19} y={28} w={26} h={24} /><Face y={37} /><Shine x={19} y={14} h={10} /></>;
      break;
    case "sachet":
      body = <><path d="M10 16l6-6 6 6 6-6 6 6 6-6 6 6 6-6v68H10z" fill={col} /><rect x="10" y="72" width="44" height="12" rx="2" fill={col} opacity=".75" /><Label x={17} y={36} w={30} h={24} /><Face y={45} /><Shine x={15} y={24} h={10} /></>;
      break;
  }
  return (
    <svg className={className} width={size * (64 / 88)} height={size} viewBox="0 0 64 88" aria-hidden="true">{body}</svg>
  );
}

/** Blob cảm xúc */
export function MoodBlob({ mood, size = 48, className }: { mood: string; size?: number; className?: string }) {
  const m = MOOD_BY_KEY[mood];
  if (!m) return null;
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: m.svg }} />
  );
}

/** Gương mặt minh hoạ tình trạng da */
export function SkinFace({ skin, size = 48, className }: { skin: string; size?: number; className?: string }) {
  const m = SKIN_BY_KEY[skin];
  if (!m) return null;
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: m.svg }} />
  );
}

/** Bộ icon UI Hairline (https://hairlineui.com/icons, MIT) cho thanh tab & nút */
export { HAIRLINE_ICONS as Glyph, Icon, type IconName, type IconProps, type IconVariant };

export function G({
  name,
  size = 20,
  width: _width,
  variant,
  active,
  className,
}: {
  name: IconName;
  size?: number;
  width?: number;
  variant?: IconVariant;
  active?: boolean;
  className?: string;
}) {
  void _width;
  return <Icon name={name} size={size} variant={variant} active={active} className={className} />;
}
