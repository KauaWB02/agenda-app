"use client";

import { useEffect, useState } from "react";

export type DeviceClock = {
  now: Date;
  ready: boolean;
  timeZone: string;
  offsetLabel: string;
};

const PLACEHOLDER = new Date(0);

function getOffsetLabel(date: Date): string {
  const offsetMin = -date.getTimezoneOffset();
  const sign = offsetMin >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMin);
  const hh = String(Math.floor(abs / 60)).padStart(2, "0");
  const mm = String(abs % 60).padStart(2, "0");
  return `UTC${sign}${hh}:${mm}`;
}

export function useDeviceClock(): DeviceClock {
  const [now, setNow] = useState<Date>(PLACEHOLDER);
  const [ready, setReady] = useState(false);
  const [timeZone, setTimeZone] = useState("local");
  const [offsetLabel, setOffsetLabel] = useState("UTC+00:00");

  useEffect(() => {
    const tick = () => {
      const next = new Date();
      setNow(next);
      setOffsetLabel(getOffsetLabel(next));
    };

    tick();
    setReady(true);
    try {
      setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    } catch {
      setTimeZone("local");
    }

    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, []);

  return {
    now,
    ready,
    timeZone,
    offsetLabel,
  };
}
