import { cookies } from "next/headers";
import {
  AgendaEvent,
  formatInTimeZone,
  normalizeTimeZone,
} from "@/lib/events";

export const GOOGLE_TOKEN_COOKIE = "agora_google_tokens";
export const GOOGLE_SCOPE = [
  "openid",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/userinfo.profile",
  "https://www.googleapis.com/auth/calendar.events",
].join(" ");

export type GoogleTokens = {
  access_token: string;
  refresh_token?: string;
  expires_at: number;
  email?: string;
  name?: string;
  picture?: string;
};

export function isGoogleConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim(),
  );
}

export function getOrigin(req: Request): string {
  const envOrigin = process.env.GOOGLE_REDIRECT_ORIGIN?.trim();
  if (envOrigin) return envOrigin.replace(/\/$/, "");

  const forwardedHost = req.headers.get("x-forwarded-host");
  const forwardedProto = req.headers.get("x-forwarded-proto") ?? "https";
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost.split(",")[0].trim()}`;
  }

  return new URL(req.url).origin;
}

export function getRedirectUri(req: Request): string {
  const explicit = process.env.GOOGLE_REDIRECT_URI?.trim();
  if (explicit) return explicit;
  return `${getOrigin(req)}/api/google/callback`;
}

export async function readTokens(): Promise<GoogleTokens | null> {
  const jar = await cookies();
  const raw = jar.get(GOOGLE_TOKEN_COOKIE)?.value;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(raw, "base64url").toString("utf8"),
    ) as GoogleTokens;
    if (!parsed.access_token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function writeTokens(tokens: GoogleTokens): Promise<void> {
  const jar = await cookies();
  const value = Buffer.from(JSON.stringify(tokens), "utf8").toString(
    "base64url",
  );
  jar.set(GOOGLE_TOKEN_COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearTokens(): Promise<void> {
  const jar = await cookies();
  jar.delete(GOOGLE_TOKEN_COOKIE);
}

export async function exchangeCode(
  code: string,
  redirectUri: string,
): Promise<GoogleTokens> {
  const body = new URLSearchParams({
    code,
    client_id: process.env.GOOGLE_CLIENT_ID!,
    client_secret: process.env.GOOGLE_CLIENT_SECRET!,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Falha ao trocar código Google: ${text}`);
  }

  const data = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
  };

  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + data.expires_in * 1000,
  };
}

export async function refreshAccessToken(
  tokens: GoogleTokens,
): Promise<GoogleTokens> {
  if (!tokens.refresh_token) return tokens;

  const body = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    client_secret: process.env.GOOGLE_CLIENT_SECRET!,
    refresh_token: tokens.refresh_token,
    grant_type: "refresh_token",
  });

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!res.ok) {
    throw new Error("Sessão Google expirada. Conecte novamente.");
  }

  const data = (await res.json()) as {
    access_token: string;
    expires_in: number;
  };

  return {
    ...tokens,
    access_token: data.access_token,
    expires_at: Date.now() + data.expires_in * 1000,
  };
}

export async function getValidTokens(): Promise<GoogleTokens | null> {
  let tokens = await readTokens();
  if (!tokens) return null;

  if (tokens.expires_at < Date.now() + 60_000) {
    tokens = await refreshAccessToken(tokens);
    await writeTokens(tokens);
  }

  return tokens;
}

export type GoogleProfile = {
  email?: string;
  name?: string;
  picture?: string;
};

export async function fetchGoogleProfile(
  accessToken: string,
): Promise<GoogleProfile> {
  const res = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return {};
  const data = (await res.json()) as GoogleProfile;
  return {
    email: data.email,
    name: data.name,
    picture: data.picture,
  };
}

type GoogleCalendarEvent = {
  id?: string;
  summary?: string;
  description?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
};

function toGoogleDateTime(localInput: string): string {
  // 2026-11-29T10:00 -> 2026-11-29T10:00:00
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(localInput)) {
    return `${localInput}:00`;
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(localInput)) {
    return localInput.slice(0, 19);
  }
  return `${localInput.slice(0, 10)}T00:00:00`;
}

function agendaToGoogleBody(event: AgendaEvent, timeZone: string) {
  // Popup reminders → Google Agenda shows a notification on the phone.
  // The *sound* itself is controlled by the phone's Calendar notification
  // settings (Google API cannot set a custom ringtone).
  const reminders = {
    useDefault: false,
    overrides: [
      { method: "popup" as const, minutes: 30 },
      { method: "popup" as const, minutes: 10 },
      { method: "popup" as const, minutes: 0 },
    ],
  };

  const tz = normalizeTimeZone(timeZone);

  if (event.allDay) {
    const startDay = event.start.slice(0, 10);
    const endDay = event.end.slice(0, 10);
    return {
      summary: event.title,
      description: event.notes || undefined,
      start: { date: startDay },
      end: { date: endDay },
      reminders,
    };
  }

  return {
    summary: event.title,
    description: event.notes || undefined,
    start: {
      dateTime: toGoogleDateTime(event.start),
      timeZone: tz,
    },
    end: {
      dateTime: toGoogleDateTime(event.end),
      timeZone: tz,
    },
    reminders,
  };
}

export function googleEventIdFromAgenda(eventId: string): string | null {
  if (!eventId.startsWith("google-")) return null;
  return eventId.slice("google-".length);
}

export async function upsertGoogleEvent(
  accessToken: string,
  event: AgendaEvent,
  timeZone: string,
): Promise<AgendaEvent> {
  const body = agendaToGoogleBody(event, timeZone);
  const existingId = googleEventIdFromAgenda(event.id);

  const res = await fetch(
    existingId
      ? `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(existingId)}`
      : "https://www.googleapis.com/calendar/v3/calendars/primary/events",
    {
      method: existingId ? "PATCH" : "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Falha ao salvar no Google Agenda: ${text}`);
  }

  const saved = (await res.json()) as GoogleCalendarEvent;
  const mapped = googleEventToAgenda(saved, timeZone);
  if (!mapped) {
    throw new Error("Google Agenda não retornou o evento salvo.");
  }
  return {
    ...mapped,
    // Prefer the wall times the user typed (avoids server TZ drift)
    title: event.title,
    notes: event.notes,
    start: event.start,
    end: event.end,
    allDay: event.allDay,
  };
}

export async function deleteGoogleEvent(
  accessToken: string,
  eventId: string,
): Promise<void> {
  const googleId = googleEventIdFromAgenda(eventId);
  if (!googleId) return;

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(googleId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  // 410/404 = already gone
  if (!res.ok && res.status !== 404 && res.status !== 410) {
    const text = await res.text();
    throw new Error(`Falha ao apagar no Google Agenda: ${text}`);
  }
}

export function googleEventToAgenda(
  event: GoogleCalendarEvent,
  timeZone: string,
): AgendaEvent | null {
  const startRaw = event.start?.dateTime ?? event.start?.date;
  const endRaw = event.end?.dateTime ?? event.end?.date;
  if (!startRaw || !event.id) return null;

  const allDay = Boolean(event.start?.date && !event.start?.dateTime);
  if (allDay) {
    const startDay = startRaw.slice(0, 10);
    const endDay = (endRaw ?? startRaw).slice(0, 10);
    return {
      id: `google-${event.id}`,
      title: event.summary?.trim() || "Evento do Google Agenda",
      notes: event.description?.trim() || "",
      start: `${startDay}T00:00`,
      end: `${endDay}T23:59`,
      allDay: true,
    };
  }

  const startInstant = new Date(startRaw);
  const endInstant = endRaw
    ? new Date(endRaw)
    : new Date(startInstant.getTime() + 60 * 60_000);

  if (Number.isNaN(startInstant.getTime()) || Number.isNaN(endInstant.getTime())) {
    return null;
  }

  return {
    id: `google-${event.id}`,
    title: event.summary?.trim() || "Evento do Google Agenda",
    notes: event.description?.trim() || "",
    start: formatInTimeZone(startInstant, timeZone),
    end: formatInTimeZone(endInstant, timeZone),
    allDay: false,
  };
}

export async function fetchCalendarEvents(
  accessToken: string,
  timeMin: Date,
  timeMax: Date,
  timeZone: string,
): Promise<AgendaEvent[]> {
  const params = new URLSearchParams({
    timeMin: timeMin.toISOString(),
    timeMax: timeMax.toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "250",
  });

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Falha ao ler Google Agenda: ${text}`);
  }

  const data = (await res.json()) as { items?: GoogleCalendarEvent[] };
  const tz = normalizeTimeZone(timeZone);
  return (data.items ?? [])
    .map((item) => googleEventToAgenda(item, tz))
    .filter((e): e is AgendaEvent => Boolean(e));
}
