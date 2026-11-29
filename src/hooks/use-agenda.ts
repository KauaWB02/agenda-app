"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AgendaEvent,
  loadEvents,
  mergeImported,
  parseIcs,
  saveEvents,
} from "@/lib/events";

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

  const upsert = useCallback((event: AgendaEvent) => {
    setEvents((prev) => {
      const exists = prev.some((e) => e.id === event.id);
      if (exists) return prev.map((e) => (e.id === event.id ? event : e));
      return [...prev, event];
    });
    setToast("Compromisso salvo");
  }, []);

  const remove = useCallback((id: string) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
    setToast("Compromisso removido");
  }, []);

  const importIcs = useCallback((text: string) => {
    const imported = parseIcs(text);
    if (imported.length === 0) {
      setToast("Nenhum evento encontrado no arquivo");
      return 0;
    }
    setEvents((prev) => mergeImported(prev, imported));
    setToast(
      imported.length === 1
        ? "1 evento importado da agenda"
        : `${imported.length} eventos importados da agenda`,
    );
    return imported.length;
  }, []);

  return {
    events,
    ready,
    toast,
    upsert,
    remove,
    importIcs,
    dismissToast: () => setToast(null),
  };
}
