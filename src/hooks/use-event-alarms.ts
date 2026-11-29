"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AgendaEvent } from "@/lib/events";
import { parseLocalInput } from "@/lib/events";
import {
  AlarmPermission,
  alarmKey,
  getAlarmPermission,
  loadFiredAlarms,
  playAlarmTone,
  requestAlarmPermission,
  saveFiredAlarms,
  showSystemNotification,
  startAlarmLoop,
  stopAlarmSound,
  unlockAlarmAudio,
} from "@/lib/alarm";

export type ActiveAlarm = {
  event: AgendaEvent;
  firedAt: number;
};

type Options = {
  events: AgendaEvent[];
  now: Date;
  ready: boolean;
  enabled: boolean;
};

export function useEventAlarms({ events, now, ready, enabled }: Options) {
  const [permission, setPermission] = useState<AlarmPermission>("default");
  const [active, setActive] = useState<ActiveAlarm | null>(null);
  const [audioReady, setAudioReady] = useState(false);
  const firedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setPermission(getAlarmPermission());
    firedRef.current = loadFiredAlarms();
    return () => stopAlarmSound();
  }, []);

  const enableAlarms = useCallback(async () => {
    const unlocked = await unlockAlarmAudio();
    setAudioReady(unlocked);
    const next = await requestAlarmPermission();
    setPermission(next);
    // Immediate audible confirm so user knows speaker works
    playAlarmTone(1);
    return next;
  }, []);

  const testSound = useCallback(async () => {
    const unlocked = await unlockAlarmAudio();
    setAudioReady(unlocked);
    await startAlarmLoop();
    window.setTimeout(() => stopAlarmSound(), 5200);
  }, []);

  const dismiss = useCallback(() => {
    stopAlarmSound();
    setActive(null);
  }, []);

  useEffect(() => {
    if (!ready || !enabled) return;

    const nowMs = now.getTime();
    for (const event of events) {
      if (event.allDay) continue;
      const startMs = parseLocalInput(event.start).getTime();
      const endMs = parseLocalInput(event.end).getTime();
      const key = alarmKey(event.id, event.start);

      const due =
        nowMs >= startMs &&
        nowMs < startMs + 60_000 &&
        nowMs <= endMs + 60_000;

      if (!due || firedRef.current.has(key)) continue;

      firedRef.current.add(key);
      saveFiredAlarms(firedRef.current);

      void startAlarmLoop();
      const timeLabel = parseLocalInput(event.start).toLocaleTimeString(
        "pt-BR",
        { hour: "2-digit", minute: "2-digit" },
      );
      showSystemNotification(
        `Alarme: ${event.title}`,
        `Horário ${timeLabel} — toque em Parar alarme`,
      );
      setActive({ event, firedAt: nowMs });
      break;
    }
  }, [events, now, ready, enabled]);

  return {
    permission,
    active,
    audioReady,
    enableAlarms,
    testSound,
    dismiss,
  };
}
