/**
 * Bộ chuông hộp nhạc Web Audio thuần (không cần file mp3, chạy 100% offline).
 * Chỉ phát khi người dùng chủ động chạm đèn nháy, mở cửa Mùa Vọng hoặc lắc quả cầu tuyết.
 */

export const SOUND_STORAGE_KEY = "niks-xmas-sound";

/** 14 nốt mở đầu "Silent Night" (Đêm Thánh Vô Cùng) ở cung Đô trưởng, âm sắc hộp nhạc ấm áp */
export const SILENT_NIGHT_HZ: readonly number[] = [
  392.0,  // G4 - Si-
  440.0,  // A4 - lent
  392.0,  // G4 - night,
  329.63, // E4 - ho-ly night
  392.0,  // G4 - All
  440.0,  // A4 - is
  392.0,  // G4 - calm,
  329.63, // E4 - all is bright
  587.33, // D5 - Round
  587.33, // D5 - yon
  493.88, // B4 - Vir-gin
  523.25, // C5 - Mo-ther
  523.25, // C5 - and
  392.0,  // G4 - Child
];

let sharedCtx: AudioContext | null = null;

export function getSharedAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const win = window as Window & { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const Ctor = win.AudioContext || win.webkitAudioContext;
  if (!Ctor) return null;
  try {
    if (!sharedCtx || sharedCtx.state === "closed") sharedCtx = new Ctor();
    if (sharedCtx && sharedCtx.state !== "running") {
      sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function getAudioContext(): AudioContext | null {
  return getSharedAudioContext();
}

/** Mặc định bật chuông (chỉ kêu khi người dùng chạm); có thể tắt trong bảng Mùa Vọng */
export function getSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return localStorage.getItem(SOUND_STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

const muteListeners = new Set<() => void>();

/** Đăng ký lắng nghe khi người dùng tắt âm toàn cục (ví dụ từ RitualMode hoặc AdventModal) */
export function onSoundMute(fn: () => void): () => void {
  muteListeners.add(fn);
  return () => { muteListeners.delete(fn); };
}

export function setSoundEnabled(on: boolean): void {
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(SOUND_STORAGE_KEY, on ? "on" : "off");
    } catch {}
  }
  if (!on) muteListeners.forEach((fn) => fn());
}

export function nextMelodyIndex(current: number): number {
  if (!Number.isFinite(current) || current < 0) return 0;
  return (Math.floor(current) + 1) % SILENT_NIGHT_HZ.length;
}

/** Phát 1 nốt hộp nhạc celesta ấm áp (cho phép truyền destination GainNode để fade mượt) */
export function playCelestaTone(
  ctx: AudioContext,
  freq: number,
  delaySec = 0,
  peak = 0.1,
  dur = 1.15,
  destination?: AudioNode,
): void {
  const t0 = Math.max(ctx.currentTime, ctx.currentTime + delaySec);
  const dest = destination ?? ctx.destination;

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain1 = ctx.createGain();
  const gain2 = ctx.createGain();

  osc1.type = "triangle";
  osc1.frequency.setValueAtTime(freq, t0);

  osc2.type = "sine";
  osc2.frequency.setValueAtTime(freq * 2, t0);

  gain1.gain.setValueAtTime(0.0001, t0);
  gain1.gain.linearRampToValueAtTime(peak, t0 + 0.01);
  gain1.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  gain2.gain.setValueAtTime(0.0001, t0);
  gain2.gain.linearRampToValueAtTime(peak * 0.28, t0 + 0.008);
  gain2.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.65);

  osc1.connect(gain1);
  gain1.connect(dest);
  osc2.connect(gain2);
  gain2.connect(dest);

  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(t0 + dur + 0.04);
  osc2.stop(t0 + dur * 0.7 + 0.04);
}

/** Chơi nốt tiếp theo trong giai điệu "Silent Night" khi chạm bóng đèn dây thông */
export function playSilentNightNote(stepIndex: number): void {
  if (!getSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const idx = ((Math.floor(stepIndex) % SILENT_NIGHT_HZ.length) + SILENT_NIGHT_HZ.length) % SILENT_NIGHT_HZ.length;
  playCelestaTone(ctx, SILENT_NIGHT_HZ[idx], 0, 0.11, 1.25);
}

/** Hợp âm mở quà / bóc dấu sáp ấm áp (C5 – E5 – G5 – C6) */
export function playChimeChord(): void {
  if (!getSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
    playCelestaTone(ctx, hz, i * 0.075, 0.075, 1.35);
  });
}

/** Tiếng chuông gió tuyết rơi lấp lánh khi lắc quả cầu tuyết */
export function playSnowShimmer(): void {
  if (!getSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  [783.99, 987.77, 1174.66, 1567.98].forEach((hz, i) => {
    playCelestaTone(ctx, hz, i * 0.055, 0.055, 0.9);
  });
}

/** Mở khoá AudioContext ngay trong thao tác chạm của người dùng (để chuông hẹn giờ kêu được trên iOS Safari) */
export function primeAudio(): void {
  if (!getSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const buf = ctx.createBuffer(1, 1, ctx.sampleRate || 22050);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);
  } catch {}
}

/** Chuông hai nốt dịu nhẹ báo hết giờ một bước trong Chế độ Nghi thức (E5 – B5) */
export function playRitualBell(): void {
  if (!getSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playCelestaTone(ctx, 659.25, 0, 0.085, 1.3);
  playCelestaTone(ctx, 987.77, 0.16, 0.075, 1.5);
}
