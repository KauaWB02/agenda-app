const FIRED_KEY = "agora-alarms-fired-v1";

export type AlarmPermission = NotificationPermission | "unsupported";

export function getAlarmPermission(): AlarmPermission {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

export async function requestAlarmPermission(): Promise<AlarmPermission> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  if (Notification.permission === "granted") return "granted";
  if (Notification.permission === "denied") return "denied";
  return Notification.requestPermission();
}

export function loadFiredAlarms(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(FIRED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as string[];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

export function saveFiredAlarms(fired: Set<string>): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    FIRED_KEY,
    JSON.stringify(Array.from(fired).slice(-200)),
  );
}

export function alarmKey(eventId: string, start: string): string {
  return `${eventId}::${start}`;
}

let audioEl: HTMLAudioElement | null = null;
let audioUrl: string | null = null;
let primed = false;
let ringing = false;
let webLoopTimer: number | null = null;
let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  return audioCtx;
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

/** Build a short looping alarm WAV (two-tone) as object URL. */
function buildAlarmWavUrl(): string {
  const sampleRate = 22050;
  const durationSec = 1.6;
  const samples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + samples * 2);
  const view = new DataView(buffer);

  writeString(view, 0, "RIFF");
  view.setUint32(4, 36 + samples * 2, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, "data");
  view.setUint32(40, samples * 2, true);

  for (let i = 0; i < samples; i++) {
    const t = i / sampleRate;
    // Alternate 880Hz / 1175Hz bursts like a phone alarm
    const segment = Math.floor(t / 0.2) % 2 === 0 ? 880 : 1174.7;
    const envelope =
      t % 0.2 < 0.16 ? Math.min(1, (t % 0.2) / 0.02) * 0.55 : 0;
    const sample = Math.sin(2 * Math.PI * segment * t) * envelope;
    const int16 = Math.max(-1, Math.min(1, sample)) * 0x7fff;
    view.setInt16(44 + i * 2, int16, true);
  }

  const blob = new Blob([buffer], { type: "audio/wav" });
  return URL.createObjectURL(blob);
}

function ensureAudioElement(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (audioEl) return audioEl;

  audioUrl = buildAlarmWavUrl();
  audioEl = new Audio(audioUrl);
  audioEl.preload = "auto";
  audioEl.loop = true;
  audioEl.setAttribute("playsinline", "true");
  audioEl.setAttribute("webkit-playsinline", "true");
  return audioEl;
}

function vibrateAlarm(): void {
  try {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([500, 180, 500, 180, 500, 180, 700]);
    }
  } catch {
    // ignore
  }
}

function beepBurst(ctx: AudioContext, when: number): void {
  const pattern: Array<{ freq: number; at: number; dur: number }> = [
    { freq: 880, at: 0, dur: 0.18 },
    { freq: 1174.7, at: 0.2, dur: 0.18 },
    { freq: 880, at: 0.4, dur: 0.18 },
    { freq: 1174.7, at: 0.6, dur: 0.18 },
    { freq: 880, at: 0.9, dur: 0.22 },
    { freq: 1174.7, at: 1.15, dur: 0.22 },
  ];

  for (const step of pattern) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = step.freq;
    const start = when + step.at;
    const end = start + step.dur;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.35, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(end + 0.02);
  }
}

function startWebAudioFallbackLoop(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  void ctx.resume();
  beepBurst(ctx, ctx.currentTime);
  if (webLoopTimer != null) window.clearInterval(webLoopTimer);
  webLoopTimer = window.setInterval(() => {
    if (!ringing) return;
    const live = getAudioContext();
    if (!live) return;
    void live.resume();
    beepBurst(live, live.currentTime);
  }, 1700);
}

/**
 * Must run from a user tap. Primes HTMLAudio (keep-alive at volume 0)
 * so later alarms can raise volume without a new gesture.
 */
export async function unlockAlarmAudio(): Promise<boolean> {
  const audio = ensureAudioElement();
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      // ignore
    }
  }
  if (!audio) return false;

  try {
    audio.muted = false;
    audio.volume = 0.001;
    audio.loop = true;
    await audio.play();
    // Keep a near-silent loop alive so mobile allows later volume boost
    audio.volume = 0.001;
    primed = true;
    return true;
  } catch {
    primed = false;
    return false;
  }
}

export function playAlarmTone(_cycles = 1): void {
  void (async () => {
    const audio = ensureAudioElement();
    if (!audio) {
      startWebAudioFallbackLoop();
      window.setTimeout(() => stopAlarmSound(), 3200);
      return;
    }
    try {
      audio.loop = false;
      audio.volume = 1;
      audio.currentTime = 0;
      await audio.play();
      window.setTimeout(() => {
        if (!ringing) {
          audio.pause();
          audio.currentTime = 0;
          if (primed) {
            audio.loop = true;
            audio.volume = 0.001;
            void audio.play().catch(() => undefined);
          }
        }
      }, 3200);
    } catch {
      startWebAudioFallbackLoop();
      window.setTimeout(() => stopAlarmSound(), 3200);
    }
  })();
  vibrateAlarm();
}

export async function startAlarmLoop(): Promise<void> {
  ringing = true;
  vibrateAlarm();

  const audio = ensureAudioElement();
  if (audio) {
    try {
      audio.loop = true;
      audio.muted = false;
      audio.volume = 1;
      audio.currentTime = 0;
      await audio.play();
      // Re-trigger vibrate while ringing
      if (webLoopTimer != null) window.clearInterval(webLoopTimer);
      webLoopTimer = window.setInterval(() => {
        if (!ringing) return;
        vibrateAlarm();
      }, 2000);
      return;
    } catch {
      // fall through to Web Audio
    }
  }

  startWebAudioFallbackLoop();
}

export function stopAlarmSound(): void {
  ringing = false;
  if (webLoopTimer != null) {
    window.clearInterval(webLoopTimer);
    webLoopTimer = null;
  }
  try {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(0);
    }
  } catch {
    // ignore
  }

  if (audioEl) {
    audioEl.pause();
    audioEl.currentTime = 0;
    if (primed) {
      // restore keep-alive silent loop
      audioEl.loop = true;
      audioEl.volume = 0.001;
      void audioEl.play().catch(() => undefined);
    }
  }
}

export function isAlarmRinging(): boolean {
  return ringing;
}

export function showSystemNotification(title: string, body: string): void {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  try {
    new Notification(title, {
      body,
      tag: `agora-${title}-${body}`,
    });
  } catch {
    // ignore
  }
}
