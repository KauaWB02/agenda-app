"use client";

import { useCallback, useEffect, useState } from "react";
import type { AgendaEvent } from "@/lib/events";

export type GoogleAccountStatus = {
  configured: boolean;
  connected: boolean;
  email: string | null;
  name: string | null;
  picture: string | null;
  mode: string;
};

const disconnected: GoogleAccountStatus = {
  configured: false,
  connected: false,
  email: null,
  name: null,
  picture: null,
  mode: "ics-only",
};

export function useGoogleAccount(onToast: (message: string) => void) {
  const [status, setStatus] = useState<GoogleAccountStatus | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/google/status");
      const data = (await res.json()) as GoogleAccountStatus;
      setStatus(data);
      return data;
    } catch {
      setStatus(disconnected);
      return disconnected;
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const pullEvents = useCallback(async (): Promise<AgendaEvent[]> => {
    const res = await fetch("/api/google/sync", { method: "POST" });
    const data = (await res.json()) as {
      error?: string;
      events?: AgendaEvent[];
    };
    if (!res.ok) {
      throw new Error(data.error || "Não foi possível sincronizar a agenda");
    }
    return data.events ?? [];
  }, []);

  const pushEvent = useCallback(
    async (event: AgendaEvent, timeZone: string): Promise<AgendaEvent> => {
      const res = await fetch("/api/google/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event, timeZone }),
      });
      const data = (await res.json()) as {
        error?: string;
        event?: AgendaEvent;
      };
      if (!res.ok || !data.event) {
        throw new Error(data.error || "Não foi possível salvar no Google");
      }
      return data.event;
    },
    [],
  );

  const deleteRemote = useCallback(async (id: string) => {
    if (!id.startsWith("google-")) return;
    const res = await fetch(
      `/api/google/events?id=${encodeURIComponent(id)}`,
      { method: "DELETE" },
    );
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      throw new Error(data.error || "Não foi possível apagar no Google");
    }
  }, []);

  const disconnect = useCallback(async () => {
    setBusy(true);
    try {
      await fetch("/api/google/disconnect", { method: "POST" });
      onToast("Conta Google desconectada");
      await refresh();
    } finally {
      setBusy(false);
    }
  }, [onToast, refresh]);

  return {
    status,
    busy,
    refresh,
    pullEvents,
    pushEvent,
    deleteRemote,
    disconnect,
  };
}
