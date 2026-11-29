export type AgendaEvent = {
  id: string;
  title: string;
  notes: string;
  start: string; // ISO local datetime
  end: string;
  allDay: boolean;
};

export const STORAGE_KEY = "agora-events-v1";

export function createId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function loadEvents(): AgendaEvent[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedEvents();
    const parsed = JSON.parse(raw) as AgendaEvent[];
    if (!Array.isArray(parsed)) return seedEvents();
    return parsed;
  } catch {
    return seedEvents();
  }
}

export function saveEvents(events: AgendaEvent[]): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
}

function seedEvents(): AgendaEvent[] {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();

  const at = (hour: number, minute: number, durationMin: number) => {
    const start = new Date(y, m, d, hour, minute, 0, 0);
    const end = new Date(start.getTime() + durationMin * 60_000);
    return { start: toLocalInput(start), end: toLocalInput(end) };
  };

  const morning = at(9, 0, 45);
  const lunch = at(12, 30, 60);
  const evening = at(18, 0, 30);

  return [
    {
      id: createId(),
      title: "Reunião de alinhamento",
      notes: "Evento de exemplo — edite ou apague à vontade.",
      start: morning.start,
      end: morning.end,
      allDay: false,
    },
    {
      id: createId(),
      title: "Almoço",
      notes: "",
      start: lunch.start,
      end: lunch.end,
      allDay: false,
    },
    {
      id: createId(),
      title: "Revisar o dia",
      notes: "Anotar prioridades de amanhã.",
      start: evening.start,
      end: evening.end,
      allDay: false,
    },
  ];
}

export function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Valid IANA zone for Google Calendar / Intl (never "local"). */
export function normalizeTimeZone(timeZone: string | null | undefined): string {
  const raw = timeZone?.trim();
  if (!raw || raw === "local") {
    if (typeof Intl !== "undefined") {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      } catch {
        return "UTC";
      }
    }
    return "UTC";
  }
  try {
    Intl.DateTimeFormat("en-US", { timeZone: raw }).format(new Date());
    return raw;
  } catch {
    return "UTC";
  }
}

/**
 * Format an instant as datetime-local wall time in a specific IANA zone.
 * Use this on the server (Render=UTC) so 18:00 in Brazil does not become 21:00.
 */
export function formatInTimeZone(date: Date, timeZone: string): string {
  const tz = normalizeTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "00";

  let hour = get("hour");
  // Some engines emit "24" for midnight
  if (hour === "24") hour = "00";

  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}

export function parseLocalInput(value: string): Date {
  // Treat as local wall time
  const [datePart, timePart = "00:00"] = value.split("T");
  const [yy, mm, dd] = datePart.split("-").map(Number);
  const [hh, mi] = timePart.split(":").map(Number);
  return new Date(yy, (mm || 1) - 1, dd || 1, hh || 0, mi || 0, 0, 0);
}

export function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function eventsForDay(events: AgendaEvent[], day: Date): AgendaEvent[] {
  return events
    .filter((event) => sameDay(parseLocalInput(event.start), day))
    .sort(
      (a, b) =>
        parseLocalInput(a.start).getTime() - parseLocalInput(b.start).getTime(),
    );
}

export function formatTimeRange(event: AgendaEvent, locale = "pt-BR"): string {
  if (event.allDay) return "Dia inteiro";
  const start = parseLocalInput(event.start);
  const end = parseLocalInput(event.end);
  const opts: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
  };
  return `${start.toLocaleTimeString(locale, opts)} – ${end.toLocaleTimeString(locale, opts)}`;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toIcsUtc(date: Date): string {
  return (
    date.getUTCFullYear().toString() +
    pad2(date.getUTCMonth() + 1) +
    pad2(date.getUTCDate()) +
    "T" +
    pad2(date.getUTCHours()) +
    pad2(date.getUTCMinutes()) +
    pad2(date.getUTCSeconds()) +
    "Z"
  );
}

function escapeIcs(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function eventsToIcs(events: AgendaEvent[]): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Agora//Agenda e Relogio//PT",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];

  for (const event of events) {
    const start = parseLocalInput(event.start);
    const end = parseLocalInput(event.end);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.id}@agora.app`,
      `DTSTAMP:${toIcsUtc(new Date())}`,
      `DTSTART:${toIcsUtc(start)}`,
      `DTEND:${toIcsUtc(end)}`,
      `SUMMARY:${escapeIcs(event.title)}`,
    );
    if (event.notes.trim()) {
      lines.push(`DESCRIPTION:${escapeIcs(event.notes)}`);
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

function unfoldIcs(text: string): string {
  return text.replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "");
}

function parseIcsDate(value: string): Date | null {
  const cleaned = value.trim();
  // YYYYMMDD
  if (/^\d{8}$/.test(cleaned)) {
    const y = Number(cleaned.slice(0, 4));
    const m = Number(cleaned.slice(4, 6)) - 1;
    const d = Number(cleaned.slice(6, 8));
    return new Date(y, m, d, 0, 0, 0, 0);
  }
  // YYYYMMDDTHHMMSSZ or local
  const match = cleaned.match(
    /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/,
  );
  if (!match) return null;
  const [, ys, ms, ds, hs, mis, ss, z] = match;
  if (z) {
    return new Date(
      Date.UTC(
        Number(ys),
        Number(ms) - 1,
        Number(ds),
        Number(hs),
        Number(mis),
        Number(ss),
      ),
    );
  }
  return new Date(
    Number(ys),
    Number(ms) - 1,
    Number(ds),
    Number(hs),
    Number(mis),
    Number(ss),
  );
}

function unescapeIcs(text: string): string {
  return text
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\");
}

export function parseIcs(text: string): AgendaEvent[] {
  const unfolded = unfoldIcs(text.replace(/\r\n/g, "\n").replace(/\r/g, "\n"));
  const blocks = unfolded.split("BEGIN:VEVENT").slice(1);
  const events: AgendaEvent[] = [];

  for (const block of blocks) {
    const body = block.split("END:VEVENT")[0] ?? "";
    const lines = body.split("\n").map((l) => l.trim()).filter(Boolean);
    let title = "Evento importado";
    let notes = "";
    let start: Date | null = null;
    let end: Date | null = null;
    let uid = "";

    for (const line of lines) {
      const idx = line.indexOf(":");
      if (idx === -1) continue;
      const keyPart = line.slice(0, idx);
      const value = line.slice(idx + 1);
      const key = keyPart.split(";")[0].toUpperCase();

      if (key === "SUMMARY") title = unescapeIcs(value);
      if (key === "DESCRIPTION") notes = unescapeIcs(value);
      if (key === "UID") uid = value;
      if (key === "DTSTART") start = parseIcsDate(value);
      if (key === "DTEND") end = parseIcsDate(value);
    }

    if (!start) continue;
    if (!end) {
      end = new Date(start.getTime() + 60 * 60_000);
    }

    events.push({
      id: uid ? `ics-${uid}` : createId(),
      title: title || "Evento importado",
      notes,
      start: toLocalInput(start),
      end: toLocalInput(end),
      allDay: false,
    });
  }

  return events;
}

export function mergeImported(
  existing: AgendaEvent[],
  imported: AgendaEvent[],
): AgendaEvent[] {
  const byId = new Map(existing.map((e) => [e.id, e]));
  for (const event of imported) {
    byId.set(event.id, event);
  }
  return Array.from(byId.values());
}
