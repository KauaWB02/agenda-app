import { connection } from "next/server";
import { NextResponse } from "next/server";
import { normalizeTimeZone } from "@/lib/events";
import {
  fetchCalendarEvents,
  getValidTokens,
  isGoogleConfigured,
} from "@/lib/google";

export async function POST(req: Request) {
  await connection();

  if (!isGoogleConfigured()) {
    return NextResponse.json(
      { error: "Google Agenda não configurado." },
      { status: 503 },
    );
  }

  try {
    const tokens = await getValidTokens();
    if (!tokens) {
      return NextResponse.json(
        { error: "Conecte sua conta Google primeiro." },
        { status: 401 },
      );
    }

    let timeZone = "UTC";
    try {
      const body = (await req.json()) as { timeZone?: string };
      timeZone = normalizeTimeZone(body.timeZone);
    } catch {
      timeZone = "UTC";
    }

    const now = new Date();
    const timeMin = new Date(now.getTime() - 7 * 24 * 60 * 60_000);
    const timeMax = new Date(now.getTime() + 21 * 24 * 60 * 60_000);

    const events = await fetchCalendarEvents(
      tokens.access_token,
      timeMin,
      timeMax,
      timeZone,
    );

    return NextResponse.json({
      ok: true,
      count: events.length,
      email: tokens.email ?? null,
      timeZone,
      events,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Falha ao sincronizar.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
