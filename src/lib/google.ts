import { cookies } from "next/headers";
import {
  AgendaEvent,
  toLocalInput,
} from "@/lib/events";

export const GOOGLE_TOKEN_COOKIE = "agora_google_tokens";
export const GOOGLE_SCOPE =
  "https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/userinfo.email";

export type GoogleTokens = {
  access_token: string;
  refresh_token?: string;
  expires_at: number;
  email?: string;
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

export async function fetchGoogleEmail(
  accessToken: string,
): Promise<string | undefined> {
  const res = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return undefined;
  const data = (await res.json()) as { email?: string };
  return data.email;
}

type GoogleCalendarEvent = {
  id?: string;
  summary?: string;
  description?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
};

function fromGoogleDate(value: string, endOfDay = false): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split("-").map(Number);
    if (endOfDay) return new Date(y, m - 1, d, 23, 59, 0, 0);
    return new Date(y, m - 1, d, 0, 0, 0, 0);
  }
  return new Date(value);
}

export function googleEventToAgenda(event: GoogleCalendarEvent): AgendaEvent | null {
  const startRaw = event.start?.dateTime ?? event.start?.date;
  const endRaw = event.end?.dateTime ?? event.end?.date;
  if (!startRaw || !event.id) return null;

  const allDay = Boolean(event.start?.date && !event.start?.dateTime);
  const start = fromGoogleDate(startRaw, false);
  const end = endRaw
    ? fromGoogleDate(endRaw, allDay)
    : new Date(start.getTime() + 60 * 60_000);

  return {
    id: `google-${event.id}`,
    title: event.summary?.trim() || "Evento do Google Agenda",
    notes: event.description?.trim() || "",
    start: toLocalInput(start),
    end: toLocalInput(end),
    allDay,
  };
}

export async function fetchCalendarEvents(
  accessToken: string,
  timeMin: Date,
  timeMax: Date,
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
  return (data.items ?? [])
    .map(googleEventToAgenda)
    .filter((e): e is AgendaEvent => Boolean(e));
}
