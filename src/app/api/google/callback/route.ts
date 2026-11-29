import { NextResponse } from "next/server";
import {
  exchangeCode,
  fetchGoogleProfile,
  getOrigin,
  getRedirectUri,
  isGoogleConfigured,
  writeTokens,
} from "@/lib/google";

export async function GET(req: Request) {
  const origin = getOrigin(req);
  const fail = (message: string) =>
    NextResponse.redirect(
      `${origin}/?google=error&message=${encodeURIComponent(message)}`,
    );

  if (!isGoogleConfigured()) {
    return fail("Google Agenda não configurado.");
  }

  const url = new URL(req.url);
  const error = url.searchParams.get("error");
  if (error) {
    return fail("Conexão com Google cancelada.");
  }

  const code = url.searchParams.get("code");
  if (!code) {
    return fail("Código de autorização ausente.");
  }

  try {
    const redirectUri = getRedirectUri(req);
    const tokens = await exchangeCode(code, redirectUri);
    const profile = await fetchGoogleProfile(tokens.access_token);
    await writeTokens({
      ...tokens,
      email: profile.email,
      name: profile.name,
      picture: profile.picture,
    });
    return NextResponse.redirect(`${origin}/?google=connected`);
  } catch {
    return fail("Não foi possível conectar ao Google Agenda.");
  }
}
