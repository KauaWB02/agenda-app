import { connection } from "next/server";
import { NextResponse } from "next/server";
import type { AgendaEvent } from "@/lib/events";
import { normalizeTimeZone } from "@/lib/events";
import {
  deleteGoogleEvent,
  getValidTokens,
  isGoogleConfigured,
  upsertGoogleEvent,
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
        { error: "Faça login com Google primeiro." },
        { status: 401 },
      );
    }

    const body = (await req.json()) as {
      event?: AgendaEvent;
      timeZone?: string;
    };

    if (!body.event?.title || !body.event.start || !body.event.end) {
      return NextResponse.json(
        { error: "Evento inválido." },
        { status: 400 },
      );
    }

    const timeZone = normalizeTimeZone(body.timeZone);
    const saved = await upsertGoogleEvent(
      tokens.access_token,
      body.event,
      timeZone,
    );

    return NextResponse.json({ ok: true, event: saved });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Falha ao salvar no Google.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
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
        { error: "Faça login com Google primeiro." },
        { status: 401 },
      );
    }

    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID ausente." }, { status: 400 });
    }

    await deleteGoogleEvent(tokens.access_token, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Falha ao apagar no Google.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
