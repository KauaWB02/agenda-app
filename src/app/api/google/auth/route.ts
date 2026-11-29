import { NextResponse } from "next/server";
import {
  GOOGLE_SCOPE,
  getRedirectUri,
  isGoogleConfigured,
} from "@/lib/google";

export async function GET(req: Request) {
  if (!isGoogleConfigured()) {
    return NextResponse.json(
      {
        error:
          "Google Agenda ainda não está configurado. Adicione GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET nos Secrets do app.",
      },
      { status: 503 },
    );
  }

  const redirectUri = getRedirectUri(req);
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GOOGLE_SCOPE,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
  });

  return NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params}`,
  );
}
