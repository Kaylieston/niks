/**
 * Hộp nhạc Giáng Sinh đa âm thuần Web Audio (100% offline, không cần file mp3).
 * Phát 5 bản thánh ca / nhạc Giáng Sinh kinh điển bằng âm sắc celesta ấm áp, tự dừng khi khoá màn hình.
 */
import { useEffect, useState } from "react";
import { getSharedAudioContext, onSoundMute, playCelestaTone, primeAudio, setSoundEnabled } from "./chimes";

export type MusicScope = "advent" | "everywhere";
export const MUSIC_SCOPE_KEY = "niks-music-scope";

export type CarolNote = {
  /** Danh sách nốt MIDI vang cùng lúc (giai điệu + bè trầm ấm) */
  midi: number[];
  /** Trường độ tính theo phách */
  beats: number;
};

export type Carol = {
  id: string;
  titleVi: string;
  titleEn: string;
  bpm: number;
  notes: CarolNote[];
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

/** 5 bản nhạc Giáng Sinh public-domain soạn riêng cho hộp nhạc celesta */
export const CAROLS: readonly Carol[] = [
  {
    id: "silent-night",
    titleVi: "Đêm Thánh Vô Cùng",
    titleEn: "Silent Night",
    bpm: 84,
    notes: [
      { midi: [67, 60], beats: 1.5 }, { midi: [69], beats: 0.5 }, { midi: [67], beats: 1 },
      { midi: [64, 60], beats: 3 },
      { midi: [67, 60], beats: 1.5 }, { midi: [69], beats: 0.5 }, { midi: [67], beats: 1 },
      { midi: [64, 60], beats: 3 },
      { midi: [74, 55], beats: 2 }, { midi: [74], beats: 1 },
      { midi: [71, 55], beats: 3 },
      { midi: [72, 60], beats: 2 }, { midi: [72], beats: 1 },
      { midi: [67, 64], beats: 3 },
      { midi: [69, 53], beats: 2 }, { midi: [69], beats: 1 },
      { midi: [72, 53], beats: 1.5 }, { midi: [71], beats: 0.5 }, { midi: [69], beats: 1 },
      { midi: [67, 60], beats: 1.5 }, { midi: [69], beats: 0.5 }, { midi: [67], beats: 1 },
      { midi: [64, 60], beats: 3 },
      { midi: [69, 53], beats: 2 }, { midi: [69], beats: 1 },
      { midi: [72, 53], beats: 1.5 }, { midi: [71], beats: 0.5 }, { midi: [69], beats: 1 },
      { midi: [67, 60], beats: 1.5 }, { midi: [69], beats: 0.5 }, { midi: [67], beats: 1 },
      { midi: [64, 60], beats: 3 },
      { midi: [74, 55], beats: 2 }, { midi: [74], beats: 1 },
      { midi: [77, 55], beats: 1.5 }, { midi: [74], beats: 0.5 }, { midi: [71], beats: 1 },
      { midi: [72, 60], beats: 3 },
      { midi: [76, 60], beats: 3 },
      { midi: [72, 55], beats: 1 }, { midi: [67], beats: 1 }, { midi: [64], beats: 1 },
      { midi: [67, 55], beats: 1.5 }, { midi: [65], beats: 0.5 }, { midi: [62], beats: 1 },
      { midi: [72, 64, 60], beats: 4.5 },
    ],
  },
  {
    id: "o-holy-night",
    titleVi: "Đêm Thánh (O Holy Night)",
    titleEn: "O Holy Night",
    bpm: 78,
    notes: [
      { midi: [64, 60], beats: 1.5 }, { midi: [64], beats: 1 }, { midi: [64], beats: 0.5 },
      { midi: [67, 60], beats: 2 }, { midi: [67], beats: 1 },
      { midi: [69, 53], beats: 1.5 }, { midi: [69], beats: 0.5 }, { midi: [65], beats: 1 },
      { midi: [69, 53], beats: 1.5 }, { midi: [72], beats: 1.5 },
      { midi: [67, 60], beats: 1.5 }, { midi: [67], beats: 0.5 }, { midi: [64], beats: 1 },
      { midi: [62, 55], beats: 1.5 }, { midi: [60], beats: 1.5 },
      { midi: [64, 60], beats: 1.5 }, { midi: [65], beats: 0.5 }, { midi: [67], beats: 1 },
      { midi: [65, 55], beats: 1.5 }, { midi: [62], beats: 1.5 },
      { midi: [60, 64], beats: 3 },
      { midi: [67, 55], beats: 1.5 }, { midi: [67], beats: 0.5 }, { midi: [69], beats: 1 },
      { midi: [67, 60], beats: 1.5 }, { midi: [72], beats: 1.5 },
      { midi: [71, 55], beats: 1.5 }, { midi: [69], beats: 0.5 }, { midi: [67], beats: 1 },
      { midi: [69, 53], beats: 1.5 }, { midi: [67], beats: 1.5 },
      { midi: [72, 60], beats: 2 }, { midi: [71], beats: 1 },
      { midi: [69, 53], beats: 1.5 }, { midi: [67], beats: 1.5 },
      { midi: [64, 60], beats: 1.5 }, { midi: [62, 55], beats: 1.5 },
      { midi: [72, 64, 60], beats: 4 },
    ],
  },
  {
    id: "joy-to-the-world",
    titleVi: "Phước Cho Nhân Loại",
    titleEn: "Joy to the World",
    bpm: 98,
    notes: [
      { midi: [72, 60], beats: 1 }, { midi: [71], beats: 0.75 }, { midi: [69], beats: 0.25 },
      { midi: [67, 60], beats: 1.5 }, { midi: [65], beats: 0.5 },
      { midi: [64, 60], beats: 1 }, { midi: [62, 55], beats: 1 }, { midi: [60, 52], beats: 1.5 }, { midi: [67], beats: 0.5 },
      { midi: [69, 53], beats: 1.5 }, { midi: [69], beats: 0.5 }, { midi: [71, 55], beats: 1.5 }, { midi: [71], beats: 0.5 },
      { midi: [72, 60], beats: 3 }, { midi: [72], beats: 0.5 }, { midi: [72], beats: 0.5 },
      { midi: [71], beats: 0.5 }, { midi: [69], beats: 0.5 }, { midi: [67, 60], beats: 0.75 }, { midi: [65], beats: 0.25 }, { midi: [64], beats: 1 },
      { midi: [64, 60], beats: 0.5 }, { midi: [64], beats: 0.5 }, { midi: [64], beats: 0.5 }, { midi: [65], beats: 0.5 },
      { midi: [67, 60], beats: 1.5 }, { midi: [65], beats: 0.25 }, { midi: [64], beats: 0.25 },
      { midi: [62, 55], beats: 0.5 }, { midi: [62], beats: 0.5 }, { midi: [62], beats: 0.5 }, { midi: [64], beats: 0.5 },
      { midi: [65, 55], beats: 1.5 }, { midi: [64], beats: 0.25 }, { midi: [62], beats: 0.25 },
      { midi: [60, 52], beats: 0.5 }, { midi: [72, 60], beats: 1.5 }, { midi: [69, 53], beats: 0.5 },
      { midi: [67, 60], beats: 0.75 }, { midi: [65], beats: 0.25 }, { midi: [64], beats: 0.5 }, { midi: [65], beats: 0.5 },
      { midi: [64, 60], beats: 1 }, { midi: [62, 55], beats: 1 }, { midi: [72, 64, 60], beats: 3 },
    ],
  },
  {
    id: "we-wish-you",
    titleVi: "Chúc Mừng Giáng Sinh",
    titleEn: "We Wish You a Merry Christmas",
    bpm: 112,
    notes: [
      { midi: [67], beats: 1 },
      { midi: [72, 60], beats: 1 }, { midi: [72], beats: 0.5 }, { midi: [74], beats: 0.5 }, { midi: [72], beats: 0.5 }, { midi: [71], beats: 0.5 },
      { midi: [69, 53], beats: 1 }, { midi: [69], beats: 1 }, { midi: [69], beats: 1 },
      { midi: [74, 55], beats: 1 }, { midi: [74], beats: 0.5 }, { midi: [76], beats: 0.5 }, { midi: [74], beats: 0.5 }, { midi: [72], beats: 0.5 },
      { midi: [71, 55], beats: 1 }, { midi: [67], beats: 1 }, { midi: [67], beats: 1 },
      { midi: [76, 60], beats: 1 }, { midi: [76], beats: 0.5 }, { midi: [77], beats: 0.5 }, { midi: [76], beats: 0.5 }, { midi: [74], beats: 0.5 },
      { midi: [72, 53], beats: 1 }, { midi: [69], beats: 1 }, { midi: [67], beats: 0.5 }, { midi: [67], beats: 0.5 },
      { midi: [69, 53], beats: 1 }, { midi: [74, 55], beats: 1 }, { midi: [71], beats: 1 },
      { midi: [72, 60, 64], beats: 3 },
    ],
  },
  {
    id: "jingle-bells",
    titleVi: "Chuông Ngân Vang (Jingle Bells)",
    titleEn: "Jingle Bells",
    bpm: 118,
    notes: [
      { midi: [76, 60], beats: 1 }, { midi: [76], beats: 1 }, { midi: [76, 64], beats: 2 },
      { midi: [76, 60], beats: 1 }, { midi: [76], beats: 1 }, { midi: [76, 64], beats: 2 },
      { midi: [76, 60], beats: 1 }, { midi: [79], beats: 1 }, { midi: [72, 60], beats: 1.5 }, { midi: [74], beats: 0.5 }, { midi: [76, 60], beats: 3 },
      { midi: [77, 53], beats: 1 }, { midi: [77], beats: 1 }, { midi: [77, 53], beats: 1.5 }, { midi: [77], beats: 0.5 },
      { midi: [77, 60], beats: 1 }, { midi: [76], beats: 1 }, { midi: [76], beats: 1 }, { midi: [76], beats: 0.5 }, { midi: [76], beats: 0.5 },
      { midi: [76, 55], beats: 1 }, { midi: [74], beats: 1 }, { midi: [74], beats: 1 }, { midi: [76], beats: 1 }, { midi: [74, 55], beats: 2 }, { midi: [79], beats: 2 },
      { midi: [76, 60], beats: 1 }, { midi: [76], beats: 1 }, { midi: [76, 64], beats: 2 },
      { midi: [76, 60], beats: 1 }, { midi: [76], beats: 1 }, { midi: [76, 64], beats: 2 },
      { midi: [76, 60], beats: 1 }, { midi: [79], beats: 1 }, { midi: [72, 60], beats: 1.5 }, { midi: [74], beats: 0.5 }, { midi: [76, 60], beats: 3 },
      { midi: [77, 53], beats: 1 }, { midi: [77], beats: 1 }, { midi: [77, 53], beats: 1.5 }, { midi: [77], beats: 0.5 },
      { midi: [77, 60], beats: 1 }, { midi: [76], beats: 1 }, { midi: [76], beats: 1 }, { midi: [76], beats: 0.5 }, { midi: [76], beats: 0.5 },
      { midi: [79, 55], beats: 1 }, { midi: [79], beats: 1 }, { midi: [77], beats: 1 }, { midi: [74], beats: 1 }, { midi: [72, 60, 64], beats: 3.5 },
    ],
  },
];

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
      const ctx = this.boundCtx;
      this.masterGain = null;
      try {
        const now = ctx.currentTime;
        const cur = Math.max(0.0001, oldGain.gain.value);
        oldGain.gain.cancelScheduledValues(now);
        oldGain.gain.setValueAtTime(cur, now);
        oldGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        setTimeout(() => { try { oldGain.disconnect(); } catch {} }, 220);
      } catch {}
    }
  }

  private createFreshMaster(ctx: AudioContext): GainNode {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.connect(ctx.destination);
    this.masterGain = g;
    this.boundCtx = ctx;
    return g;
  }

  private scheduleAhead = () => {
    if (!this.playing) return;
    const ctx = getSharedAudioContext();
    if (!ctx) { this.pause(); return; }
    const master = this.masterGain && this.boundCtx === ctx ? this.masterGain : this.createFreshMaster(ctx);
    const lookahead = 0.22;

    if (this.nextTime < ctx.currentTime) {
      this.nextTime = ctx.currentTime + 0.05;
    }

    while (this.nextTime < ctx.currentTime + lookahead) {
      const carol = CAROLS[this.carolIndex];
      const item = carol.notes[this.noteIndex];
      const beatSec = 60 / carol.bpm;
      const delay = Math.max(0, this.nextTime - ctx.currentTime);
      const dur = Math.min(2.1, Math.max(0.55, item.beats * beatSec * 1.15));

      item.midi.forEach((m, i) => {
        const peak = i === 0 ? 0.55 : 0.26;
        playCelestaTone(ctx, midiToHz(m), delay, peak, dur, master);
      });

      this.nextTime += item.beats * beatSec;
      this.noteIndex++;
      if (this.noteIndex >= carol.notes.length) {
        this.noteIndex = 0;
        const nextIdx = (this.carolIndex + 1) % CAROLS.length;
        this.carolIndex = nextIdx;
        this.nextTime += 1.4; // Khoảng lặng ấm áp giữa các bản nhạc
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
    master.gain.linearRampToValueAtTime(0.16, now + 0.24);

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
