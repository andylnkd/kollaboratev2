import { NextRequest, NextResponse } from "next/server";
import { repo } from "@/db/repository";
import { requireOperatorApi } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const authCheck = await requireOperatorApi(req);
  if (!authCheck.ok) return authCheck.response;

  try {
    const voices = await repo.listVoices();
    return NextResponse.json({ voices });
  } catch (err) {
    console.error("[VOICES_LIST_ERROR]", err);
    return NextResponse.json({ error: "Failed to load voices" }, { status: 500 });
  }
}
