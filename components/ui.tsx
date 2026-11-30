"use client";
import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

/** Bảng trượt từ dưới lên kiểu iOS */
export function Sheet({ open, onClose, title, children }: {
  open: boolean; onClose: () => void; title?: string; children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open || !dialog.current) return;
    const previous = document.activeElement as HTMLElement | null;
    const sheet = dialog.current;
    const backgrounds = Array.from(document.body.children).filter((node) => node !== sheet.parentElement) as HTMLElement[];
    const inert = backgrounds.map((node) => node.inert);
    backgrounds.forEach((node) => { node.inert = true; });
    const focusable = () => Array.from(sheet.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex="0"]'));
    (focusable()[0] ?? sheet).focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close.current();
      if (event.key !== "Tab") return;
      const items = focusable();
      const first = items[0] ?? sheet;
      const last = items[items.length - 1] ?? sheet;
      if (event.shiftKey && (document.activeElement === first || document.activeElement === sheet)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === sheet)) {
        event.preventDefault();
        first.focus();
      }
    };
    sheet.addEventListener("keydown", onKey);
    return () => {
      sheet.removeEventListener("keydown", onKey);
      backgrounds.forEach((node, index) => { node.inert = inert[index]; });
      previous?.focus();
    };
  }, [open]);
  if (!open) return null;
  return createPortal(
    <div>
      <div className="scrim on" onClick={onClose} />
      <div ref={dialog} tabIndex={-1} className="sheet on" role="dialog" aria-modal="true" aria-label={title}>
        <div className="grab" />
        {title && <h3 className="sheet-title">{title}</h3>}
        {children}
      </div>
    </div>,
    document.body,
  );
}

export async function api(path: string, method: string, body?: unknown) {
  const res = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && typeof window !== "undefined") {
    window.location.href = "/sign-in";
    throw new Error("Phiên đăng nhập đã hết hạn");
  }
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Lỗi kết nối");
  return res.json();
}

/** Tiến độ dạng vòng tròn nhỏ */
export function Ring({ value, size = 54, color = "var(--rose)" }: { value: number; size?: number; color?: string }) {
  const r = size / 2 - 5, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="ring" aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,247,230,.75)" strokeWidth="6" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round"
        strokeDasharray={`${c * Math.min(1, Math.max(0, value))} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: "stroke-dasharray .8s cubic-bezier(.3,.9,.3,1)" }} />
    </svg>
  );
}
