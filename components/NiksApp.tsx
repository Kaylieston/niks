"use client";

import { useStateActions } from "./state-actions";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { CheckWrites } from "@/lib/check-writes";
import type { Scope } from "@/lib/defaults";
import { dateKey, dayIndex, parseKey, weekOf } from "@/lib/dates";
import { streak as calcStreak } from "@/lib/habits";
import { LangProvider, useI18n } from "@/lib/i18n";
import { ThemeProvider, useTheme } from "@/lib/theme";
import { statusBarColor, type ThemePref } from "@/lib/theme-logic";
import { QUICK_MOODS, moodName } from "@/lib/moods";
import { paoInfo } from "@/lib/products";
import type { BootstrapResponse, HistoryData, Mutate, State } from "@/lib/types";
import { G, MoodBlob } from "./art";
import { Ring, Sheet, useAccountApi } from "./ui";
import { Cat, mascotSays } from "./Mascot";
import { ChaletBackdrop, ChristmasParty, GarlandCanopy, GiftRibbon, HeroChristmasArt, HolidayLogo, Snowfall } from "./Christmas";
import { AdventCard, AdventModal } from "./Advent";
import {
  adventCurrentDay,
  adventRoutineGlowDays,
  adventSeasonYear,
  adventStorageKey,
  daysUntilAdvent,
  isAdventPreviewParam,
  mergeAdventMaps,
  mergeOpenedDays,
  sanitizeAdventOpened,
  type AdventOpenedMap,
} from "@/lib/advent-logic";
import { playSnowShimmer } from "@/lib/chimes";
import { getMusicScope, musicBox, setMusicScope, useMusicBox, type MusicScope } from "@/lib/music-box";
import { ProfileCard, SkinQuiz, TonightCard } from "./Smart";
import { AccountBoundary } from "./AccountBoundary";
import { AccountSettingsCard, InviteSettingsCard } from "./AuthScreens";
import { haptic } from "@/lib/haptics";
import { GOOD_DAY, dayStat } from "@/lib/habits";

const RoutineView = dynamic(() => import("./RoutineView"), { loading: TabLoading });
const ShelfView = dynamic(() => import("./ShelfView"), { loading: TabLoading });
const MoodView = dynamic(() => import("./MoodView"), { loading: TabLoading });
const ProgressView = dynamic(() => import("./ProgressView"), { loading: TabLoading });

function TabLoading() {
  const { tr } = useI18n();
  return <section className="view" role="status">{tr("Đang tải…", "Loading…")}</section>;
}

class TabErrorBoundary extends React.Component<{ fallback: React.ReactNode; children: React.ReactNode }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

type Tab = "today" | "routine" | "progress" | "shelf" | "mood";
const TABS: Tab[] = ["today", "routine", "progress", "shelf", "mood"];
export type RoutineTarget = { scope: Scope; section: string; nonce: number; ritual?: boolean };

export default function NiksApp({ accountId }: { accountId: string }) {
  return <LangProvider><ThemeProvider><AccountBoundary key={accountId} accountId={accountId}><App /></AccountBoundary></ThemeProvider></LangProvider>;
}

function App() {
  const api = useAccountApi();
  const { tr } = useI18n();
  const { xmas } = useTheme();
  const [state, setState] = useState<State | null>(null);
  const [tab, setTab] = useState<Tab>("today");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const [routineTarget, setRoutineTarget] = useState<RoutineTarget | null>(null);
  const [moodPick, setMoodPick] = useState<string | null>(null);
  const [quiz, setQuiz] = useState(false);
  const [party, setParty] = useState(0);
  const [adventModal, setAdventModal] = useState<{ open: boolean; day: number | null }>({ open: false, day: null });
  const [adventPreview, setAdventPreview] = useState<string | null>(null);
  const [localAdvent, setLocalAdvent] = useState<AdventOpenedMap>({});
  const [previewOpened, setPreviewOpened] = useState<number[]>([]);
  const [musicScope, setMusicScopeState] = useState<MusicScope>("advent");
  const [dayStamp, setDayStamp] = useState(() => dateKey());
  const music = useMusicBox();
  const sky = useSky(xmas);
  const onFirstSnowShake = useCallback(() => {
    setToastMsg((prev) => prev ?? tr("❄️ Quả cầu tuyết đã xoay!", "❄️ Snowglobe swirled!"));
  }, [tr]);
  const snow = useSnowglobe(xmas, onFirstSnowShake);

  useEffect(() => {
    try {
      setAdventPreview(new URLSearchParams(location.search).get("advent"));
      setMusicScopeState(getMusicScope());
    } catch {}
    const onVisible = () => {
      if (document.visibilityState === "visible") setDayStamp(dateKey());
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const currentUserId = state?.user.id;
  useEffect(() => {
    syncedOffline.current = false;
    if (!currentUserId) return;
    try {
      const raw = localStorage.getItem(adventStorageKey(currentUserId));
      setLocalAdvent(raw ? sanitizeAdventOpened(JSON.parse(raw)) : {});
    } catch {
      setLocalAdvent({});
    }
  }, [currentUserId]);

  useEffect(() => {
    if (!xmas) musicBox.pause();
  }, [xmas]);

  const updateMusicScope = useCallback((next: MusicScope) => {
    setMusicScopeState(next);
    setMusicScope(next);
    if (next === "advent" && !adventModal.open) musicBox.pause();
  }, [adventModal.open]);

  /** Xong một routine: mèo nhảy cổ vũ + rung */
  const celebrate = useCallback(() => {
    haptic("success");
    setParty(Date.now());
  }, []);
  useEffect(() => {
    if (!party) return;
    const t = setTimeout(() => setParty(0), 2600);
    return () => clearTimeout(t);
  }, [party]);

  const historyCursor = useRef<string | null>(null);
  const bootChecksFrom = useRef("");
  const bootstrapToday = useRef("");
  const streakRefresh = useRef({ version: 0 });
  const [streakRefreshFailed, setStreakRefreshFailed] = useState(false);
  const pageRead = useRef<Promise<void> | null>(null);
  useEffect(() => {
    let active = true;
    const refresh = streakRefresh.current;
    bootstrapToday.current = dateKey();
    api(`/api/bootstrap?today=${bootstrapToday.current}`, "GET").then((boot: BootstrapResponse) => {
      if (!active) return;
      historyCursor.current = boot.before;
      bootChecksFrom.current = boot.checksFrom;
      setState({ ...boot.state, streakCarry: { checksFrom: boot.checksFrom, days: boot.streakCarry } });
    }).catch((e) => { if (active) setError(e.message); });
    return () => {
      active = false;
      refresh.version++;
    };
  }, [api]);

  const refreshStreak = useCallback(async () => {
    const request = ++streakRefresh.current.version;
    setStreakRefreshFailed(false);
    try {
      // The original date keeps the summary boundary aligned with the retained check details.
      const boot: BootstrapResponse = await api(`/api/bootstrap?today=${bootstrapToday.current}`, "GET");
      if (streakRefresh.current.version !== request) return;
      setState((prev) => prev && { ...prev, streakCarry: { checksFrom: boot.checksFrom, days: boot.streakCarry } });
    } catch {
      if (streakRefresh.current.version === request) setStreakRefreshFailed(true);
    }
  }, [api]);

  const loadOlder = useCallback(async (until?: string) => {
    try {
      while (historyCursor.current && (!until || until < historyCursor.current)) {
        if (!pageRead.current) {
          const before = historyCursor.current;
          pageRead.current = api(`/api/history?before=${before}`, "GET").then((page: HistoryData & { before: string | null }) => {
            historyCursor.current = page.before;
            setState((prev) => {
              if (!prev) return prev;
              const productIds = new Set(prev.products.map((p) => p.id));
              const olderChecks: State["checks"] = {};
              for (const [day, entries] of Object.entries(page.checks)) {
                if (day >= bootChecksFrom.current) continue;
                const valid = Object.entries(entries).filter(([key]) => productIds.has(key.split(":")[2]));
                if (valid.length) olderChecks[day] = Object.fromEntries(valid);
              }
              return {
                ...prev, checks: { ...olderChecks, ...prev.checks },
                moods: { ...page.moods, ...prev.moods }, skin: { ...page.skin, ...prev.skin },
              };
            });
          }).finally(() => { pageRead.current = null; });
        }
        await pageRead.current;
      }
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return false;
    }
  }, [api]);
  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2200);
    return () => clearTimeout(t);
  }, [toastMsg]);
  useEffect(() => { document.body.dataset.tab = tab; }, [tab]);

  // Thanh tab ẩn khi cuộn xuống, hiện lại khi cuộn lên (hoặc khi gần đầu / cuối trang)
  const [navHidden, setNavHidden] = useState(false);
  useEffect(() => {
    let lastY = window.scrollY, ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const atBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 4;
        if (y < 40 || atBottom) setNavHidden(false);
        else if (y > lastY + 6) setNavHidden(true);
        else if (y < lastY - 6) setNavHidden(false);
        if (Math.abs(y - lastY) > 6) lastY = y;
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const mutations = useRef(Promise.resolve());
  const mutate: Mutate = useCallback((label, fn, options) => {
    const result = mutations.current.then(async () => {
      setBusy(label);
      try {
        const apply = await fn();
        setState((prev) => {
          if (!prev) return prev;
          const next = apply(prev);
          return options?.affectsStreak ? { ...next, streakCarry: null } : next;
        });
        if (options?.affectsStreak) void refreshStreak();
        setError(null);
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
        return false;
      } finally {
        setBusy(null);
      }
    });
    mutations.current = result.then(() => {});
    return result;
  }, [refreshStreak]);
  const checks = useRef(new CheckWrites());
  function writeCheck(date: string, scope: Scope, sectionKey: string, productId: string, done: boolean, previous: boolean) {
    const key = `${scope}:${sectionKey}:${productId}`;
    function apply(value: boolean) {
      setState((prev) => {
        if (!prev || !prev.products.some((p) => p.id === productId)) return prev;
        const day = { ...prev.checks[date] };
        if (value) day[key] = true;
        else delete day[key];
        return { ...prev, checks: { ...prev.checks, [date]: day } };
      });
    }
    apply(done);
    void checks.current.write(`${date}:${key}`, previous, done,
      () => api("/api/checks", "POST", { date, scope, sectionKey, productId, done }),
      (confirmed) => {
        apply(confirmed);
        haptic("warn");
        setToastMsg(tr("Chưa lưu được — kiểm tra mạng nhé", "Couldn't save — check your connection"));
      });
  }

  const go = (t: Tab) => { if (t !== tab) haptic(); setTab(t); setNavHidden(false); window.scrollTo({ top: 0 }); };

  const now = useMemo(() => new Date(), [dayStamp]); // eslint-disable-line react-hooks/exhaustive-deps
  const seasonYear = adventSeasonYear(now);
  const isPreviewMode = isAdventPreviewParam(adventPreview);
  const currentAdventDay = adventCurrentDay(now, adventPreview);
  const adventDaysLeft = daysUntilAdvent(now);
  const mergedAdventMap = useMemo(
    () => mergeAdventMaps(state?.settings.adventOpened, localAdvent),
    [state?.settings.adventOpened, localAdvent],
  );
  const openedMapRef = useRef<AdventOpenedMap>({});
  openedMapRef.current = mergedAdventMap;
  const syncedOffline = useRef(false);

  // Đồng bộ các ngày đã mở lúc offline lên Postgres khi tải xong state
  useEffect(() => {
    if (!state || isPreviewMode || syncedOffline.current) return;
    const serverDays = state.settings.adventOpened?.[seasonYear] ?? [];
    const mergedDays = mergedAdventMap[seasonYear] ?? [];
    if (mergedDays.some((d) => !serverDays.includes(d))) {
      syncedOffline.current = true;
      api("/api/settings", "PUT", { adventOpened: mergedAdventMap }).catch(() => { syncedOffline.current = false; });
    }
  }, [api, state, isPreviewMode, seasonYear, mergedAdventMap]);

  const openedAdventDays = isPreviewMode ? previewOpened : (mergedAdventMap[seasonYear] ?? []);
  const adventGlowDays = useMemo(
    () => (state ? adventRoutineGlowDays(state, seasonYear) : new Set<number>()),
    [state, seasonYear],
  );
  const openAdventDay = useCallback((day: number) => {
    if (isPreviewMode) {
      setPreviewOpened((prev) => mergeOpenedDays(prev, [day]));
      return;
    }
    const nextMap = mergeAdventMaps(openedMapRef.current, { [seasonYear]: [day] });
    openedMapRef.current = nextMap;
    setLocalAdvent(nextMap);
    if (currentUserId) {
      try { localStorage.setItem(adventStorageKey(currentUserId), JSON.stringify(nextMap)); } catch {}
    }
    setState((prev) => (prev ? { ...prev, settings: { ...prev.settings, adventOpened: nextMap } } : prev));
    api("/api/settings", "PUT", { adventOpened: nextMap }).catch(() => {});
  }, [api, isPreviewMode, seasonYear, currentUserId]);

  if (error && !state) return <div className="boot"><Image src="/icons/icon-192.png" alt="" width={84} height={84} unoptimized /><p>{tr("Không tải được dữ liệu", "Couldn't load your data")}: {error}</p></div>;
  if (!state) return <div className="boot"><Image src="/icons/icon-192.png" alt="" width={84} height={84} unoptimized className="pulse" /><p>{tr("Đang tải Niks…", "Loading Niks…")}</p></div>;

  return (
    <div className="app">
      {tab === "progress" ? (xmas ? <ChaletBackdrop /> : <div className="pbg" aria-hidden="true" />) : <SkyBackdrop phase={sky.phase} />}
      {xmas && <GarlandCanopy burst={snow.burst} />}
      {xmas && <Snowfall burst={snow.burst} />}
      <main className="views">
        {tab === "today" && (
          <TodayView
            state={state}
            mutate={mutate}
            openSettings={() => setSettings(true)}
            openQuiz={() => setQuiz(true)}
            party={!!party}
            toast={setToastMsg}
            snowBurst={snow.burst}
            onShakeSnow={snow.shake}
            musicScope={musicScope}
            musicPlaying={music.playing}
            onToggleMusic={() => {
              haptic("light");
              const playing = musicBox.toggle();
              const snap = musicBox.getSnapshot();
              setToastMsg(
                playing
                  ? tr(`🎵 Đang phát: ${snap.carol.titleVi}`, `🎵 Playing: ${snap.carol.titleEn}`)
                  : tr("Đã tạm dừng hộp nhạc", "Music box paused"),
              );
            }}
            adventCurrentDay={currentAdventDay}
            adventDaysLeft={adventDaysLeft}
            openedAdventDays={openedAdventDays}
            openAdvent={(day) => setAdventModal({ open: true, day: day ?? null })}
            startRoutine={(scope, section, ritual) => { setRoutineTarget({ scope, section, nonce: Date.now(), ritual }); go("routine"); }}
            pickMood={(k) => { setMoodPick(k); go("mood"); }}
            goShelf={() => go("shelf")}
            goProgress={() => go("progress")}
          />
        )}
        {tab !== "today" && (
          <TabErrorBoundary key={tab} fallback={(
            <section className="view" role="alert">
              <p>{tr("Không tải được tab này", "Couldn't load this tab")}</p>
              <button type="button" className="pill" onClick={() => window.location.reload()}>
                {tr("Tải lại Niks", "Reload Niks")}
              </button>
            </section>
          )}>
            {tab === "routine" && <RoutineView state={state} writeCheck={writeCheck} mutate={mutate} target={routineTarget} clearTarget={() => setRoutineTarget(null)} toast={setToastMsg} celebrate={celebrate} />}
            {tab === "progress" && <HistoryProgress state={state} loadOlder={loadOlder} />}
            {tab === "shelf" && <ShelfView state={state} mutate={mutate} toast={setToastMsg} />}
            {tab === "mood" && <MoodView loadOlder={loadOlder} state={state} mutate={mutate} preselect={moodPick} clearPreselect={() => setMoodPick(null)} toast={setToastMsg} goProgress={() => go("progress")} />}
          </TabErrorBoundary>
        )}
      </main>

      <nav className={`tabbar ${navHidden ? "hide" : ""}`} aria-label={tr("Điều hướng chính", "Main navigation")}
        style={{ "--i": TABS.indexOf(tab) } as React.CSSProperties}>
        <span className="tab-blob" aria-hidden="true" />
        <TabBtn on={tab === "today"} label={tr("Hôm nay", "Today")} icon="home" onClick={() => go("today")} />
        <TabBtn on={tab === "routine"} label={tr("Lịch trình", "Routine")} icon="routine" onClick={() => go("routine")} />
        <TabBtn on={tab === "progress"} label={tr("Tiến độ", "Progress")} icon="progress" onClick={() => go("progress")} />
        <TabBtn on={tab === "shelf"} label={tr("Tủ đồ", "Shelf")} icon="shelf" onClick={() => go("shelf")} />
        <TabBtn on={tab === "mood"} label={tr("Cảm xúc", "Mood")} icon="mood" onClick={() => go("mood")} />
      </nav>

      <Sheet open={settings} onClose={() => setSettings(false)} title={tr("Cài đặt", "Settings")}>
        <SettingsPanel
          state={state}
          mutate={mutate}
          sky={sky}
          toast={setToastMsg}
          musicScope={musicScope}
          setMusicScope={updateMusicScope}
          openQuiz={() => { setSettings(false); setQuiz(true); }}
        />
      </Sheet>

      <Sheet open={quiz} onClose={() => setQuiz(false)} title={tr("Hồ sơ da", "Skin profile")}>
        <SkinQuiz initial={state.settings.skinProfile} mutate={mutate} onDone={() => { setQuiz(false); setToastMsg(tr("Đã lưu hồ sơ da", "Skin profile saved")); }} />
      </Sheet>

      {xmas && (
        <AdventModal
          open={adventModal.open}
          initialDay={adventModal.day}
          currentDay={currentAdventDay}
          openedDays={openedAdventDays}
          glowDays={adventGlowDays}
          isPreview={isPreviewMode}
          personalLetters={state.personalLetters}
          musicScope={musicScope}
          onOpenDay={openAdventDay}
          onClose={() => setAdventModal({ open: false, day: null })}
          toast={setToastMsg}
        />
      )}

      {!!party && (
        xmas ? <ChristmasParty seed={party} /> : (
          <div className="party" key={party} aria-hidden="true">
            {Array.from({ length: 22 }, (_, i) => <i key={i} style={{ "--i": i, "--x": `${(i * 37) % 100}%` } as React.CSSProperties} />)}
            <div className="party-cat"><Cat mood="cheer" size={150} /></div>
          </div>
        )
      )}

      <div className={`toast ${toastMsg ? "on" : ""}`} role="status">{toastMsg}</div>
      {busy && <div className="saving">{tr("Đang lưu", "Saving")} {busy}…</div>}
      {error && <div className="saving err">{error}</div>}
      {streakRefreshFailed && (
        <button type="button" className="saving err" onClick={refreshStreak}>
          {tr("Thử lại cập nhật chuỗi ngày", "Retry updating streak")}
        </button>
      )}
    </div>
  );
}

function HistoryProgress({ state, loadOlder }: { state: State; loadOlder: () => Promise<boolean> }) {
  const { tr } = useI18n();
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  useEffect(() => {
    if (status !== "loading") return;
    let active = true;
    void loadOlder().then((ok) => { if (active) setStatus(ok ? "ready" : "failed"); });
    return () => { active = false; };
  }, [loadOlder, status]);
  if (status === "ready") return <ProgressView state={state} />;
  return <section className="view" role="status">{status === "failed"
    ? <button className="pill" onClick={() => setStatus("loading")}>{tr("Thử lại", "Retry loading history")}</button>
    : tr("Đang tải lịch sử…", "Loading history…")}</section>;
}

function TabBtn({ on, label, icon, onClick }: { on: boolean; label: string; icon: "home" | "routine" | "progress" | "shelf" | "mood"; onClick: () => void }) {
  return (
    <button className="tab" aria-current={on ? "page" : undefined} onClick={onClick}>
      <G name={icon} size={21} active={on} />{label}
    </button>
  );
}

/* ================= HÔM NAY ================= */
function TodayView({
  state,
  mutate,
  openSettings,
  openQuiz,
  party,
  toast,
  snowBurst,
  onShakeSnow,
  musicScope,
  musicPlaying,
  onToggleMusic,
  adventCurrentDay: curAdventDay,
  adventDaysLeft,
  openedAdventDays,
  openAdvent,
  startRoutine,
  pickMood,
  goShelf,
  goProgress,
}: {
  state: State;
  mutate: Mutate;
  openSettings: () => void;
  openQuiz: () => void;
  party: boolean;
  toast: (m: string) => void;
  snowBurst: number;
  onShakeSnow: () => void;
  musicScope: MusicScope;
  musicPlaying: boolean;
  onToggleMusic: () => void;
  adventCurrentDay: number;
  adventDaysLeft: number;
  openedAdventDays: number[];
  openAdvent: (day?: number) => void;
  startRoutine: (scope: Scope, section: string, ritual?: boolean) => void;
  pickMood: (k: string) => void;
  goShelf: () => void;
  goProgress: () => void;
}) {
  const { tr, L, lang } = useI18n();
  const { xmas, toggleSecret } = useTheme();
  const logoTap = useRef<{ n: number; t: number }>({ n: 0, t: 0 });
  const onLogoTap = () => {
    const nowMs = Date.now();
    const s = logoTap.current;
    s.n = nowMs - s.t < 2200 ? s.n + 1 : 1;
    s.t = nowMs;
    if (s.n >= 5) {
      s.n = 0;
      const enabled = toggleSecret();
      haptic("success");
      toast(enabled ? tr("🎄 Đã mở khoá giao diện Giáng sinh!", "🎄 Christmas theme unlocked!") : tr("Đã tắt giao diện Giáng sinh", "Christmas theme turned off"));
    }
  };
  const now = new Date();
  const dk = dateKey(now);
  const wk = weekOf(now, state.settings.cycleStart);
  const di = dayIndex(now);
  const faceDay = state.routines.face[wk]?.[di];
  const tod = now.getHours() < 12 ? "am" : "pm";
  const heroSec = faceDay?.sections.find((s) => s.key === tod);
  const heroDone = (heroSec?.steps ?? []).filter((st) => state.checks[dk]?.[`face:${tod}:${st.p}`]).length;
  const heroTotal = heroSec?.steps.length ?? 0;
  const todayMood = state.moods[dk];

  const streak = useMemo(() => state.streakCarry === null ? null : calcStreak(state, dk), [state, dk]);
  const todayStat = useMemo(() => dayStat(state, dk), [state, dk]);
  const yesterdayMissed = useMemo(() => {
    const y = new Date(now); y.setDate(y.getDate() - 1);
    const s = dayStat(state, dateKey(y));
    return s.planned > 0 && s.ratio < GOOD_DAY;
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  const say = mascotSays({ hour: now.getHours(), streak: streak ?? 0, todayRatio: todayStat.ratio, sectionDone: heroTotal > 0 && heroDone === heroTotal, yesterdayMissed, celebrate: party, festive: xmas });
  const [wiggle, setWiggle] = useState(0);
  useEffect(() => {
    if (xmas && snowBurst) setWiggle(snowBurst);
  }, [xmas, snowBurst]);

  const expiring = state.products.filter((p) => p.status === "active" && paoInfo(p)?.soon);
  const wish = state.products.filter((p) => p.status === "wish");


  return (
    <section className="view">
      <div className="top">
        <button className="logo-btn" type="button" onClick={onLogoTap} aria-label="Niks">
          {xmas ? <HolidayLogo size={44} /> : <Image className="logo" src="/icons/icon-192.png" alt="" width={44} height={44} unoptimized />}
        </button>
        <div className="grow">
          <div className="sub">{L.dateLong(now)}{xmas ? " 🎄" : ""}</div>
          <h1>Hi {state.user.name}</h1>
        </div>
        {xmas && musicScope === "everywhere" && (
          <button
            type="button"
            className={`iconbtn xmas-musicbtn ${musicPlaying ? "playing" : ""}`}
            aria-pressed={musicPlaying}
            aria-label={musicPlaying ? tr("Tạm dừng hộp nhạc", "Pause music box") : tr("Phát hộp nhạc Giáng Sinh", "Play Christmas music box")}
            onClick={onToggleMusic}
          >
            <G name="music" size={20} active={musicPlaying} />
          </button>
        )}
        {xmas && (
          <button
            type="button"
            className={`iconbtn xmas-snowbtn ${snowBurst ? "shaking" : ""}`}
            aria-label={tr("Lắc quả cầu tuyết", "Shake snowglobe")}
            onClick={onShakeSnow}
          >
            <G name="snowflake" size={20} />
          </button>
        )}
        <button className="iconbtn" aria-label={tr("Cài đặt", "Settings")} onClick={openSettings}><G name="gear" size={20} /></button>
      </div>

      <button className={`mascot ${say.mood}`} onClick={() => { haptic(); setWiggle(Date.now()); }} aria-label={lang === "en" ? say.en : say.vi}>
        <span key={wiggle} className={`mascot-cat ${wiggle ? "boop" : ""}`}>
          <Cat mood={say.mood} size={84} festive={xmas} />
          {xmas && !!wiggle && (
            <span className="boop-sparks" aria-hidden="true">
              {[[-34, -28], [34, -26], [-40, 2], [40, 4], [-24, 30], [26, 28], [0, -38], [0, 36]].map(([bx, by], i) => (
                <i key={i} style={{ "--bx": `${bx}px`, "--by": `${by}px` } as React.CSSProperties} />
              ))}
            </span>
          )}
        </span>
        <span className="bubble">{lang === "en" ? say.en : say.vi}</span>
      </button>

      <div className="hero">
        <span className="chip glass">{L.week[wk]} · {faceDay?.focus || tr("Ngày thường", "Regular day")}</span>
        <h2>{tod === "am" ? tr("Routine buổi sáng", "Morning routine") : tr("Routine buổi tối", "Evening routine")}</h2>
        <p>{heroTotal ? tr(`${heroTotal} bước · đã xong ${heroDone}`, `${heroTotal} steps · ${heroDone} done`) : tr("Hôm nay không có bước nào.", "Nothing planned today.")}</p>
        <div className="hero-actions">
          <button className="pill" onClick={() => startRoutine("face", tod)}>
            {heroDone && heroDone < heroTotal ? tr("Làm tiếp", "Continue") : tr("Bắt đầu", "Start")} <G name="arrow" size={16} width={2.5} />
          </button>
          {heroTotal > 0 && (
            <button
              type="button"
              className="hero-ritual-btn"
              aria-label={tr("Bắt đầu nghi thức hướng dẫn", "Start guided ritual")}
              title={tr("Nghi thức hướng dẫn", "Guided ritual")}
              onClick={() => startRoutine("face", tod, true)}
            >
              ✨
            </button>
          )}
        </div>
        {xmas ? (
          <HeroChristmasArt value={heroTotal ? heroDone / heroTotal : 0} />
        ) : (
          <>
            <Image className="moon" src="/icons/icon-512.png" alt="" width={132} height={132} unoptimized />
            <div className="hero-ring"><Ring value={heroTotal ? heroDone / heroTotal : 0} /></div>
          </>
        )}
      </div>

      {xmas && (
        <AdventCard
          currentDay={curAdventDay}
          daysLeft={adventDaysLeft}
          openedDays={openedAdventDays}
          onOpen={openAdvent}
        />
      )}

      <TonightCard state={state} mutate={mutate} openRoutine={() => startRoutine("face", "pm")} />

      <div className="card">
        <div className="label">{tr("Check-in mỗi ngày", "Daily check-in")}</div>
        <div className="h3">{todayMood ? tr(`Hôm nay bạn thấy ${moodName(todayMood.mood, "vi").toLowerCase()}`, `Today you feel ${moodName(todayMood.mood, "en").toLowerCase()}`) : tr("Hôm nay bạn thấy thế nào?", "How are you feeling today?")}</div>
        <div className="quickmood">
          {QUICK_MOODS.map((k) => (
            <button key={k} onClick={() => pickMood(k)} aria-pressed={todayMood?.mood === k}>
              <MoodBlob mood={k} size={44} />{moodName(k, lang)}
            </button>
          ))}
        </div>
      </div>

      <div className="twocol">
        <button className="mini sky" onClick={goProgress}>
          {xmas && <GiftRibbon color="pine" />}
          <div className="label">{tr("Chuỗi ngày", "Streak")}{xmas ? " 🎄" : ""}</div>
          <div className="big">{streak === null ? "…" : tr(`${streak} ngày`, `${streak} day${streak === 1 ? "" : "s"}`)}</div>
          <div className="small">{tr("Hoàn thành từ 80% các bước mỗi ngày", "Days with 80%+ of steps done")}</div>
        </button>
        <button className="mini blush" onClick={goShelf}>
          {xmas && <GiftRibbon color="berry" />}
          <div className="label">{expiring.length ? tr("Sắp hết hạn", "Expiring soon") : tr("Muốn mua", "Wishlist")}{xmas ? " 🎁" : ""}</div>
          <div className="big">{expiring.length || wish.length} {tr("món", (expiring.length || wish.length) === 1 ? "item" : "items")}</div>
          <div className="small">{expiring.length ? expiring.map((p) => p.name).slice(0, 2).join(", ") : tr("Mở tủ đồ để xem", "Open your shelf")}</div>
        </button>
      </div>

      <ProfileCard state={state} openQuiz={openQuiz} />

      <p className="foot">{tr("Niks · điều chỉnh theo phản ứng thực tế của da bạn nhé.", "Niks · adjust to how your skin actually responds.")}</p>
    </section>
  );
}

/* ================= CÀI ĐẶT ================= */
function SettingsPanel({
  state,
  mutate,
  sky,
  toast,
  musicScope,
  setMusicScope: onMusicScope,
  openQuiz,
}: {
  state: State;
  mutate: Mutate;
  sky: ReturnType<typeof useSky>;
  toast: (m: string) => void;
  musicScope: MusicScope;
  setMusicScope: (s: MusicScope) => void;
  openQuiz: () => void;
}) {
  const { saveSettings } = useStateActions();
  const { tr, lang, setLang, L } = useI18n();
  const theme = useTheme();
  return (
    <div className="settings">
      <AccountSettingsCard user={state.user} toast={toast} />
      {state.user.role === "admin" && <InviteSettingsCard toast={toast} />}
      {theme.showSetting && (
        <div className="card">
          <div className="h3">{tr("Giao diện lễ hội", "Holiday theme")}</div>
          <div className="seg" role="group" aria-label={tr("Giao diện lễ hội", "Holiday theme")}>
            {(["auto", "xmas", "off"] as ThemePref[]).map((k) => (
              <button key={k} aria-pressed={theme.pref === k} onClick={() => { haptic(); theme.setPref(k); }}>
                {k === "auto" ? tr("Tự động", "Auto") : k === "xmas" ? tr("Giáng sinh", "Christmas") : tr("Tắt", "Off")}
              </button>
            ))}
          </div>
          <p className="small">{tr("Tự động bật từ 1/12 đến 5/1.", "Turns on automatically from Dec 1 to Jan 5.")}</p>
          {theme.xmas && (
            <div className="music-setting">
              <div className="label">{tr("Hộp nhạc Giáng Sinh", "Christmas music box")}</div>
              <div className="seg" role="group" aria-label={tr("Phạm vi hộp nhạc", "Music box scope")}>
                <button aria-pressed={musicScope === "advent"} onClick={() => { haptic(); onMusicScope("advent"); }}>
                  {tr("Trong Mùa Vọng", "Advent only")}
                </button>
                <button aria-pressed={musicScope === "everywhere"} onClick={() => { haptic(); onMusicScope("everywhere"); }}>
                  {tr("Khắp ứng dụng", "Everywhere")}
                </button>
              </div>
              <p className="small">{tr("Mặc định phát trong Lịch Mùa Vọng; bật Khắp ứng dụng để nghe nhạc khi chăm da.", "Plays in Advent by default; choose Everywhere to listen across the whole app.")}</p>
            </div>
          )}
        </div>
      )}
      <div className="card">
        <div className="h3">{tr("Hồ sơ da", "Skin profile")}</div>
        <p className="small">{state.settings.skinProfile ? tr("Cập nhật khi da bạn thay đổi theo mùa.", "Update it when your skin changes with the seasons.") : tr("Trả lời 3 câu để nhận gợi ý riêng.", "Answer 3 questions for tailored suggestions.")}</p>
        <button className="pill soft" onClick={openQuiz}>{state.settings.skinProfile ? tr("Làm lại trắc nghiệm", "Retake the quiz") : tr("Bắt đầu", "Start")}</button>
      </div>
      <div className="card">
        <div className="h3">{tr("Nền theo giờ", "Time-of-day background")}</div>
        <div className="seg" role="group" aria-label={tr("Nền", "Background")}>
          {(["auto", "am", "day", "pm"] as const).map((k) => (
            <button key={k} aria-pressed={sky.pref === k} onClick={() => { haptic(); sky.setPref(k); }}>
              {k === "auto" ? tr("Tự động", "Auto") : k === "am" ? tr("Bình minh", "Sunrise") : k === "day" ? tr("Ban ngày", "Daytime") : tr("Đêm sao", "Starry")}
            </button>
          ))}
        </div>
      </div>
      <div className="card">
        <div className="h3">{tr("Ngôn ngữ", "Language")}</div>
        <div className="seg" role="group" aria-label={tr("Ngôn ngữ", "Language")}>
          <button aria-pressed={lang === "vi"} onClick={() => setLang("vi")}>Tiếng Việt</button>
          <button aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
        </div>
      </div>
      <div className="card">
        <div className="h3">{tr("Chu kỳ 2 tuần", "2-week cycle")}</div>
        <p className="small">{tr("Tuần này đang là", "This week is")} <strong>{L.week[weekOf(new Date(), state.settings.cycleStart)]}</strong>.</p>
        <label className="field">{tr("Ngày bắt đầu chu kỳ", "Cycle start date")}
          <input type="date" value={state.settings.cycleStart}
            onChange={(e) => { const cycleStart = e.target.value; mutate(tr("chu kỳ", "cycle"), () => saveSettings({ cycleStart }), { affectsStreak: true }); }} />
        </label>
        <button className="pill soft" onClick={() => {
          const d = parseKey(state.settings.cycleStart); d.setDate(d.getDate() + 7);
          mutate(tr("chu kỳ", "cycle"), () => saveSettings({ cycleStart: dateKey(d) }), { affectsStreak: true });
        }}>{tr("Đổi sang tuần còn lại", "Switch to the other week")}</button>
      </div>
    </div>
  );
}

/* ================= NỀN THEO GIỜ ================= */
export type SkyPhase = "am" | "day" | "pm";
type SkyPref = SkyPhase | "auto";
const SKY_KEY = "niks-sky";
const phaseAt = (h: number): SkyPhase => (h >= 5 && h < 11 ? "am" : h >= 11 && h < 17 ? "day" : "pm");

function useSky(xmas: boolean) {
  const [pref, setPrefState] = useState<SkyPref>("auto");
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    try {
      const v = new URLSearchParams(location.search).get("sky") ?? localStorage.getItem(SKY_KEY);
      if (v === "am" || v === "day" || v === "pm" || v === "auto") setPrefState(v);
    } catch {}
    const t = setInterval(() => setHour(new Date().getHours()), 60_000);
    return () => clearInterval(t);
  }, []);
  const phase = pref === "auto" ? phaseAt(hour) : pref;
  useEffect(() => {
    document.body.dataset.sky = phase;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", statusBarColor(phase, xmas));
  }, [phase, xmas]);
  const setPref = (p: SkyPref) => { setPrefState(p); try { localStorage.setItem(SKY_KEY, p); } catch {} };
  return { pref, setPref, phase };
}

function SkyBackdrop({ phase }: { phase: SkyPhase }) {
  return (
    <div className={`skybg skybg-${phase}`} aria-hidden="true">
      {phase === "am" && <><span className="sun-disc" /><span className="cloud c1" /><span className="cloud c2" /></>}
      {phase === "day" && <><span className="cloud c1" /><span className="cloud c2" /></>}
      {phase === "pm" && <>
        {Array.from({ length: 36 }, (_, i) => (
          <i key={i} className="star" style={{ left: `${(i * 53) % 100}%`, top: `${(i * 29) % 62}%`, "--tw": `${2 + (i % 5)}s`, "--s": `${1 + (i % 3)}px` } as React.CSSProperties} />
        ))}
        <span className="shoot" />
        <span className="moon-disc" />
        <span className="lagoon" />
      </>}
    </div>
  );
}

type DeviceMotionEventIOS = typeof DeviceMotionEvent & { requestPermission?: () => Promise<string> };

/* ================= QUẢ CẦU TUYẾT (LẮC ĐIỆN THOẠI / CHẠM NÚT) ================= */
function useSnowglobe(enabled: boolean, onFirstShake?: () => void) {
  const [burst, setBurst] = useState(0);
  const [motionGranted, setMotionGranted] = useState(() => {
    if (typeof window === "undefined" || typeof DeviceMotionEvent === "undefined") return false;
    return typeof (DeviceMotionEvent as DeviceMotionEventIOS).requestPermission !== "function";
  });
  const lastAt = useRef(0);
  const askedMotion = useRef(false);
  const toasted = useRef(false);
  const onShakeRef = useRef(onFirstShake);
  onShakeRef.current = onFirstShake;

  const fire = useCallback((showToast = false) => {
    const nowMs = Date.now();
    if (nowMs - lastAt.current < 900) return;
    lastAt.current = nowMs;
    haptic("medium");
    playSnowShimmer();
    setBurst(nowMs);
    if (showToast && !toasted.current) {
      toasted.current = true;
      onShakeRef.current?.();
    }
  }, []);

  useEffect(() => {
    if (!burst) return;
    const t = setTimeout(() => setBurst(0), 3500);
    return () => clearTimeout(t);
  }, [burst]);

  useEffect(() => {
    if (!enabled || !motionGranted || typeof window === "undefined") return;
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a || (a.x == null && a.y == null && a.z == null)) return;
      const mag = Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0);
      if (Math.abs(mag - 9.81) > 18 && Date.now() - lastAt.current > 4000) {
        fire(true);
      }
    };
    window.addEventListener("devicemotion", onMotion);
    return () => window.removeEventListener("devicemotion", onMotion);
  }, [enabled, motionGranted, fire]);

  const shake = useCallback(() => {
    if (!askedMotion.current && typeof DeviceMotionEvent !== "undefined") {
      const req = (DeviceMotionEvent as DeviceMotionEventIOS).requestPermission;
      if (typeof req === "function") {
        askedMotion.current = true;
        req.call(DeviceMotionEvent)
          .then((res) => { if (res === "granted") setMotionGranted(true); })
          .catch(() => {});
      }
    }
    fire(true);
  }, [fire]);

  return { burst, shake };
}
