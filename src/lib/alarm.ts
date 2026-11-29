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
  // Keep recent only to avoid unbounded growth
  const list = Array.from(fired).slice(-200);
  window.localStorage.setItem(FIRED_KEY, JSON.stringify(list));
}

export function alarmKey(eventId: string, start: string): string {
  return `${eventId}::${start}`;
}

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

/** Unlock audio on a user gesture (required on mobile). */
export async function unlockAlarmAudio(): Promise<void> {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    await ctx.resume();
  }
}

export function playAlarmTone(times = 4): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  void ctx.resume();
  const now = ctx.currentTime;

  for (let i = 0; i < times; i++) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = i % 2 === 0 ? 880 : 660;
    gain.gain.setValueAtTime(0.0001, now + i * 0.45);
    gain.gain.exponentialRampToValueAtTime(0.22, now + i * 0.45 + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.45 + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.45);
    osc.stop(now + i * 0.45 + 0.38);
  }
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
    // Some browsers require service worker for notifications when not focused
  }
}
