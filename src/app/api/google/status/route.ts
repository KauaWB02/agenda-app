import { connection } from "next/server";
import { NextResponse } from "next/server";
import {
  getValidTokens,
  isGoogleConfigured,
} from "@/lib/google";

export async function GET() {
  await connection();

  const configured = isGoogleConfigured();
  if (!configured) {
    return NextResponse.json({
      configured: false,
      connected: false,
      email: null,
      name: null,
      picture: null,
      mode: "ics-only",
    });
  }

  try {
    const tokens = await getValidTokens();
    return NextResponse.json({
      configured: true,
      connected: Boolean(tokens),
      email: tokens?.email ?? null,
      name: tokens?.name ?? null,
      picture: tokens?.picture ?? null,
      mode: "google",
    });
  } catch {
    return NextResponse.json({
      configured: true,
      connected: false,
      email: null,
      name: null,
      picture: null,
      mode: "google",
    });
  }
}
