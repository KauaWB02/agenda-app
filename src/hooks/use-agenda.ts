"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AgendaEvent,
  loadEvents,
  mergeImported,
  parseIcs,
  saveEvents,
} from "@/lib/events";

function notify(count: number, source: string) {
  if (count === 0) return `Nenhum evento novo em ${source}`;
  if (count === 1) return `1 evento sincronizado de ${source}`;
  return `${count} eventos sincronizados de ${source}`;
}

export function useAgenda() {
  const [events, setEvents] = useState<AgendaEvent[]>([]);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setEvents(loadEvents());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    saveEvents(events);
  }, [events, ready]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  const upsert = useCallback(
    (event: AgendaEvent, options?: { silent?: boolean; message?: string }) => {
      setEvents((prev) => {
        const exists = prev.some((e) => e.id === event.id);
        if (exists) return prev.map((e) => (e.id === event.id ? event : e));
        return [...prev, event];
      });
      if (!options?.silent) {
        setToast(options?.message ?? "Compromisso salvo");
      }
    },
    [],
  );

  const remove = useCallback(
    (id: string, options?: { silent?: boolean; message?: string }) => {
      setEvents((prev) => prev.filter((e) => e.id !== id));
      if (!options?.silent) {
        setToast(options?.message ?? "Compromisso removido");
      }
    },
    [],
  );

  const replaceId = useCallback((oldId: string, event: AgendaEvent) => {
    setEvents((prev) => {
      const withoutOld = prev.filter((e) => e.id !== oldId && e.id !== event.id);
      return [...withoutOld, event];
    });
  }, []);

  const importIcs = useCallback((text: string) => {
    const imported = parseIcs(text);
    if (imported.length === 0) {
      setToast("Nenhum evento encontrado no arquivo");
      return 0;
    }
    setEvents((prev) => mergeImported(prev, imported));
    setToast(notify(imported.length, "arquivo .ics"));
    return imported.length;
  }, []);

  const importEvents = useCallback((incoming: AgendaEvent[], source: string) => {
    if (incoming.length === 0) {
      setToast(notify(0, source));
      return 0;
    }
    setEvents((prev) => mergeImported(prev, incoming));
    setToast(notify(incoming.length, source));
    return incoming.length;
  }, []);

  return {
    events,
    ready,
    toast,
    upsert,
    remove,
    replaceId,
    importIcs,
    importEvents,
    setToast,
    dismissToast: () => setToast(null),
  };
}
