"use client";
/**
 * Chế độ Nghi thức hướng dẫn (Guided Ritual Mode):
 * - Mỗi lần một bước, tự gợi ý thời gian chờ theo hoạt chất/nhóm sản phẩm
 * - Mèo Niks đồng hành cùng đạo cụ từng bước (bọt rửa mặt, sương toner, mặt nạ giấy, kính râm chống nắng, mũ ngủ)
 * - Hết giờ chỉ ngân chuông nhẹ + rung và chờ Kaylie chạm "Xong → Bước tiếp theo" (không tự nhảy bước).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getSoundEnabled, playRitualBell, primeAudio, setSoundEnabled } from "@/lib/chimes";
import { haptic } from "@/lib/haptics";
import { useI18n } from "@/lib/i18n";
import { MIN_RITUAL_SECONDS, clampRitualSeconds, firstUncheckedIndex, formatRitualTime, planRitualStep } from "@/lib/ritual";
import { useTheme } from "@/lib/theme";
import type { Product, Step } from "@/lib/types";
import { G, ProductArt, productLook } from "./art";
import { Cat } from "./Mascot";

type TimerState = "idle" | "running" | "paused" | "done";

export function RitualMode({
  open,
  title,
  tone,
  steps,
  byId,
  isDone,
  setDone,
  onClose,
}: {
  open: boolean;
  title: string;
  tone: "am" | "pm";
  steps: Step[];
  byId: Record<string, Product>;
  isDone: (pid: string) => boolean;
  setDone: (pid: string, done: boolean) => void;
  onClose: () => void;
}) {
  const { tr, L } = useI18n();
  const { xmas } = useTheme();
  const [idx, setIdx] = useState(0);
  const [timerState, setTimerState] = useState<TimerState>("idle");
  const [totalSec, setTotalSec] = useState(45);
  const [remaining, setRemaining] = useState(45);
  const [soundOn, setSoundOn] = useState(true);

  const endsAtRef = useRef<number | null>(null);
  const rungRef = useRef(false);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const isActive = open && steps.length > 0;
  const sectionSig = `${tone}:${steps.map((s) => s.p).join(",")}`;
  const safeIdx = steps.length ? Math.min(idx, steps.length - 1) : 0;
  const curStep = steps[safeIdx];
  const curProd = curStep ? byId[curStep.p] : undefined;
  const plan = useMemo(() => planRitualStep(curProd, tone), [curProd, tone]);
  const look = productLook(curProd?.group);

  const loadStep = useCallback(
    (nextIdx: number) => {
      const clamped = steps.length ? Math.min(Math.max(0, nextIdx), steps.length - 1) : 0;
      const p = steps[clamped] ? byId[steps[clamped].p] : undefined;
      const nextPlan = planRitualStep(p, tone);
      endsAtRef.current = null;
      rungRef.current = false;
      setIdx(clamped);
      setTotalSec(nextPlan.seconds);
      setRemaining(nextPlan.seconds);
      setTimerState("idle");
    },
    [steps, byId, tone],
  );

  // Mở nghi thức tại bước đầu tiên chưa tick (và đồng bộ lại nếu đổi buổi/danh sách bước khi đang mở)
  useEffect(() => {
    if (!isActive) return;
    setSoundOn(getSoundEnabled());
    loadStep(firstUncheckedIndex(steps, isDone));
  }, [isActive, sectionSig]); // eslint-disable-line react-hooks/exhaustive-deps

  // Khoá cuộn nền & quản lý focus khi mở/đóng
  useEffect(() => {
    if (!isActive) return;
    const prevOverflow = document.body.style.overflow;
    const prevActive = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => closeBtnRef.current?.focus());
    return () => {
      document.body.style.overflow = prevOverflow;
      prevActive?.focus?.();
    };
  }, [isActive]);

  // Đếm ngược theo mốc thời gian thực (wall-clock) để không bị lệch khi khoá màn hình
  const syncClock = useCallback(() => {
    if (endsAtRef.current == null) return;
    const left = Math.max(0, Math.ceil((endsAtRef.current - Date.now()) / 1000));
    setRemaining(left);
    if (left <= 0) {
      endsAtRef.current = null;
      setTimerState("done");
      if (!rungRef.current) {
        rungRef.current = true;
        haptic("success");
        playRitualBell();
      }
    }
  }, []);

  useEffect(() => {
    if (!isActive || timerState !== "running") return;
    syncClock();
    const id = setInterval(syncClock, 250);
    const onVis = () => {
      if (document.visibilityState === "visible") syncClock();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [isActive, timerState, syncClock]);

  // Giữ màn hình sáng khi đồng hồ đang chạy (Screen Wake Lock, có request ID chống rò rỉ sentinel)
  useEffect(() => {
    if (!isActive || timerState !== "running" || typeof navigator === "undefined") return;
    type WakeLockSentinelLike = { release?: () => Promise<void> };
    type NavigatorWithWakeLock = Navigator & { wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> } };
    const wl = (navigator as NavigatorWithWakeLock).wakeLock;
    if (!wl?.request) return;
    let sentinel: WakeLockSentinelLike | null = null;
    let mounted = true;
    let reqId = 0;

    const release = () => {
      if (sentinel) {
        sentinel.release?.().catch?.(() => {});
        sentinel = null;
      }
    };

    const acquire = () => {
      if (!mounted || document.visibilityState !== "visible") return;
      const myId = ++reqId;
      wl.request("screen")
        .then((s) => {
          if (!mounted || myId !== reqId || document.visibilityState !== "visible") {
            s?.release?.().catch?.(() => {});
            return;
          }
          release();
          sentinel = s;
        })
        .catch(() => {});
    };

    acquire();
    const onVis = () => {
      if (document.visibilityState === "visible") acquire();
      else { reqId++; release(); }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      mounted = false;
      reqId++;
      document.removeEventListener("visibilitychange", onVis);
      release();
    };
  }, [isActive, timerState]);

  const startTimer = useCallback(() => {
    primeAudio();
    haptic("light");
    const base = remaining > 0 ? remaining : totalSec;
    rungRef.current = false;
    endsAtRef.current = Date.now() + base * 1000;
    setRemaining(base);
    setTimerState("running");
  }, [remaining, totalSec]);

  const pauseTimer = useCallback(() => {
    if (endsAtRef.current != null && endsAtRef.current <= Date.now()) {
      syncClock();
      return;
    }
    haptic("light");
    if (endsAtRef.current != null) {
      const left = Math.max(1, Math.ceil((endsAtRef.current - Date.now()) / 1000));
      setRemaining(left);
    }
    endsAtRef.current = null;
    setTimerState("paused");
  }, [syncClock]);

  const toggleTimer = useCallback(() => {
    if (timerState === "running") pauseTimer();
    else startTimer();
  }, [timerState, pauseTimer, startTimer]);

  const resetTimer = useCallback(() => {
    haptic("light");
    endsAtRef.current = null;
    rungRef.current = false;
    setTotalSec(plan.seconds);
    setRemaining(plan.seconds);
    setTimerState("idle");
  }, [plan.seconds]);

  const adjustTime = useCallback((delta: number) => {
    if (delta < 0 && (timerState === "done" || remaining <= MIN_RITUAL_SECONDS)) return;
    haptic("light");
    if (timerState === "running" && endsAtRef.current != null) {
      const curLeft = Math.max(0, Math.ceil((endsAtRef.current - Date.now()) / 1000));
      const nextLeft = delta < 0
        ? Math.max(MIN_RITUAL_SECONDS, Math.min(curLeft, curLeft + delta))
        : clampRitualSeconds(curLeft + delta);
      endsAtRef.current = Date.now() + nextLeft * 1000;
      setRemaining(nextLeft);
      setTotalSec((t) => Math.max(t, nextLeft));
    } else if (timerState === "done") {
      const nextLeft = clampRitualSeconds(delta);
      rungRef.current = false;
      setRemaining(nextLeft);
      setTotalSec(nextLeft);
      setTimerState("paused");
    } else {
      const nextLeft = delta < 0
        ? Math.max(MIN_RITUAL_SECONDS, Math.min(remaining, remaining + delta))
        : clampRitualSeconds(remaining + delta);
      rungRef.current = false;
      setRemaining(nextLeft);
      setTotalSec((t) => (timerState === "idle" ? nextLeft : Math.max(t, nextLeft)));
    }
  }, [timerState, remaining]);

  // Phím tắt Escape đóng, Space bật/tạm dừng hẹn giờ
  useEffect(() => {
    if (!isActive) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onClose(); return; }
      if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        toggleTimer();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isActive, onClose, toggleTimer]);

  if (!isActive) return null;

  const isLast = safeIdx >= steps.length - 1;
  const pct = totalSec > 0 ? Math.min(1, Math.max(0, (totalSec - remaining) / totalSec)) : 1;
  const ringR = 98;
  const ringC = 2 * Math.PI * ringR;
  const catMood = timerState === "done" ? "cheer" : tone === "pm" && plan.prop === "nightcap" ? "sleepy" : timerState === "running" ? "happy" : "idle";

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    haptic("light");
    if (next) { primeAudio(); playRitualBell(); }
  };

  const finishStep = () => {
    primeAudio();
    endsAtRef.current = null;
    if (curProd && !isDone(curProd.id)) {
      setDone(curProd.id, true);
    } else {
      haptic("medium");
    }
    if (isLast) {
      onClose();
    } else {
      loadStep(safeIdx + 1);
    }
  };

  return (
    <div
      className={`ritual-modal tone-${tone} ${xmas ? "is-xmas" : ""} state-${timerState}`}
      role="dialog"
      aria-modal="true"
      aria-label={tr("Chế độ Nghi thức hướng dẫn", "Guided ritual mode")}
    >
      <div className="ritual-inner">
        <div className="ritual-bar">
          <div>
            <div className="ritual-sub">{title} · {tr(`Bước ${safeIdx + 1}/${steps.length}`, `Step ${safeIdx + 1}/${steps.length}`)}</div>
            <div className="ritual-dots" role="group" aria-label={tr("Các bước trong nghi thức", "Ritual steps")}>
              {steps.map((s, i) => {
                const done = isDone(s.p);
                return (
                  <button
                    key={`${s.p}-${i}`}
                    type="button"
                    aria-current={i === safeIdx ? "step" : undefined}
                    aria-label={tr(`Bước ${i + 1}${done ? " — đã xong" : ""}`, `Step ${i + 1}${done ? " — done" : ""}`)}
                    className={`rdot-btn ${i === safeIdx ? "active" : ""} ${done ? "done" : ""}`}
                    onClick={() => { haptic("light"); loadStep(i); }}
                  />
                );
              })}
            </div>
          </div>
          <div className="ritual-bar-actions">
            <button
              type="button"
              className="ritual-ibtn"
              aria-pressed={soundOn}
              aria-label={soundOn ? tr("Tắt chuông báo", "Mute ritual chime") : tr("Bật chuông báo", "Enable ritual chime")}
              onClick={toggleSound}
            >
              {soundOn ? <G name="bell" size={18} /> : <G name="bellOff" size={18} />}
            </button>
            <button
              ref={closeBtnRef}
              type="button"
              className="ritual-ibtn"
              aria-label={tr("Đóng nghi thức", "Close ritual")}
              onClick={onClose}
            >
              <G name="close" size={18} />
            </button>
          </div>
        </div>

        {/* Vòng tròn hít thở + mèo Niks đồng hành */}
        <div className="ritual-stage">
          <button
            type="button"
            className={`ritual-ring-btn ${timerState === "running" ? "is-running" : ""} ${timerState === "done" ? "is-done" : ""}`}
            onClick={toggleTimer}
            aria-label={
              timerState === "running"
                ? tr("Tạm dừng hẹn giờ", "Pause timer")
                : timerState === "done"
                  ? tr(`Hẹn lại ${formatRitualTime(totalSec)}`, `Restart timer ${formatRitualTime(totalSec)}`)
                  : tr(`Bắt đầu hẹn giờ ${formatRitualTime(remaining)}`, `Start timer ${formatRitualTime(remaining)}`)
            }
          >
            <span className="ritual-halo" aria-hidden="true" />
            <svg className="ritual-ring-svg" viewBox="0 0 220 220" aria-hidden="true">
              <circle className="rr-track" cx="110" cy="110" r={ringR} fill="none" strokeWidth="7" />
              <circle
                className="rr-fill"
                cx="110"
                cy="110"
                r={ringR}
                fill="none"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={`${(ringC * pct).toFixed(1)} ${ringC.toFixed(1)}`}
                transform="rotate(-90 110 110)"
              />
            </svg>
            <div className="ritual-cat-wrap">
              <Cat mood={catMood} size={116} festive={xmas} ritualProp={plan.prop} />
            </div>
            <span className="ritual-time-pill" aria-live="off">
              {timerState === "done" ? "✨ 00:00" : formatRitualTime(remaining)}
            </span>
          </button>
        </div>

        {/* Thông tin sản phẩm & lời hướng dẫn */}
        <div className="ritual-info">
          <div className="ritual-prod-badge">
            <span className="ritual-mini-art" style={{ background: look.bg }}>
              <ProductArt group={curProd?.group} size={30} />
            </span>
            <span>{curProd ? L.group(curProd.group) : tr("Bước chăm da", "Care step")}</span>
          </div>
          <h2 className="ritual-name">{curProd?.name ?? tr("(Sản phẩm đã xoá)", "(Deleted product)")}</h2>
          <p className="ritual-cue" role="status" aria-live="polite">
            {timerState === "done"
              ? tr("✨ Đủ thời gian rồi! Chạm bên dưới khi bạn sẵn sàng nhé.", "✨ Time's up! Tap below whenever you're ready.")
              : (curStep?.n || curProd?.note || tr(plan.cueVi, plan.cueEn))}
          </p>
          {(curStep?.n || curProd?.note) && timerState !== "done" && (
            <p className="ritual-subcue">{tr(plan.cueVi, plan.cueEn)}</p>
          )}
        </div>

        {/* Điều khiển hẹn giờ linh hoạt */}
        <div className="ritual-timer-controls">
          <button
            type="button"
            className="ritual-tbtn"
            disabled={timerState === "done" || remaining <= MIN_RITUAL_SECONDS}
            onClick={() => adjustTime(-15)}
          >
            −15s
          </button>
          <button type="button" className="ritual-tbtn main" onClick={toggleTimer}>
            {timerState === "running" ? (
              <><G name="pause" size={15} variant="solid" />{tr("Tạm dừng", "Pause")}</>
            ) : timerState === "paused" ? (
              <><G name="play" size={15} variant="solid" />{tr("Tiếp tục", "Resume")}</>
            ) : timerState === "done" ? (
              <><G name="reset" size={15} />{tr("Hẹn lại", "Again")}</>
            ) : (
              <><G name="play" size={15} variant="solid" />{tr("Bắt đầu hẹn giờ", "Start timer")}</>
            )}
          </button>
          <button type="button" className="ritual-tbtn" onClick={() => adjustTime(30)}>+30s</button>
          {(timerState === "paused" || timerState === "done") && (
            <button type="button" className="ritual-tbtn" onClick={resetTimer} aria-label={tr("Đặt lại thời gian", "Reset timer")}>
              <G name="reset" size={15} />
            </button>
          )}
        </div>

        {/* Nút xác nhận nhẹ nhàng — chờ Kaylie chạm */}
        <div className="ritual-footer">
          <button type="button" className={`ritual-next ${timerState === "done" ? "is-ready" : ""}`} onClick={finishStep}>
            {isLast ? (
              tr("✨ Hoàn thành nghi thức", "✨ Finish ritual")
            ) : (
              <><G name="check" size={16} />{tr("Xong · Bước tiếp theo", "Done · Next step")}<G name="arrow" size={16} /></>
            )}
          </button>
          {safeIdx > 0 && (
            <button type="button" className="ritual-back-link" onClick={() => { haptic("light"); loadStep(safeIdx - 1); }}>
              <G name="arrowLeft" size={15} />{tr("Quay lại bước trước", "Back to previous step")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
