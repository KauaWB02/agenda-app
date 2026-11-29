import { NextResponse } from "next/server";
import { clearTokens } from "@/lib/google";

export async function POST() {
  await clearTokens();
  return NextResponse.json({ ok: true });
}
