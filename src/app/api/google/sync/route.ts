import { NextResponse } from "next/server";
import {
  fetchCalendarEvents,
  getValidTokens,
  isGoogleConfigured,
} from "@/lib/google";

export async function POST() {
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

    const now = new Date();
    const timeMin = new Date(now);
    timeMin.setDate(now.getDate() - 7);
    timeMin.setHours(0, 0, 0, 0);

    const timeMax = new Date(now);
    timeMax.setDate(now.getDate() + 21);
    timeMax.setHours(23, 59, 59, 999);

    const events = await fetchCalendarEvents(
      tokens.access_token,
      timeMin,
      timeMax,
    );

    return NextResponse.json({
      ok: true,
      count: events.length,
      email: tokens.email ?? null,
      events,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Falha ao sincronizar.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
