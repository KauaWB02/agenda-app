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
  const result = await Notification.requestPermission();
  return result;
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
  const list = Array.from(fired).slice(-200);
  window.localStorage.setItem(FIRED_KEY, JSON.stringify(list));
}

export function alarmKey(eventId: string, start: string): string {
  return `${eventId}::${start}`;
}

let audioCtx: AudioContext | null = null;
let loopTimer: number | null = null;
let ringing = false;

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

/** Unlock audio on a user gesture (required on mobile). */
export async function unlockAlarmAudio(): Promise<void> {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    await ctx.resume();
  }
}

function beepBurst(ctx: AudioContext, when: number): void {
  // Classic two-tone phone-style alarm pattern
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
    osc.type = "square";
    osc.frequency.value = step.freq;

    const start = when + step.at;
    const end = start + step.dur;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(end + 0.02);
  }
}

/** One short alarm phrase (does not loop). */
export function playAlarmTone(cycles = 1): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  void ctx.resume();
  const base = ctx.currentTime;
  for (let i = 0; i < cycles; i++) {
    beepBurst(ctx, base + i * 1.6);
  }
}

/** Keep ringing until stopAlarmSound() — like a phone alarm. */
export function startAlarmLoop(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  void ctx.resume();

  stopAlarmSound();
  ringing = true;
  beepBurst(ctx, ctx.currentTime);

  loopTimer = window.setInterval(() => {
    if (!ringing) return;
    const live = getAudioContext();
    if (!live) return;
    void live.resume();
    beepBurst(live, live.currentTime);
  }, 1700);
}

export function stopAlarmSound(): void {
  ringing = false;
  if (loopTimer != null) {
    window.clearInterval(loopTimer);
    loopTimer = null;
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
    // Some browsers require service worker when not focused
  }
}
