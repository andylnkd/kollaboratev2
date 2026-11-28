import { NextRequest, NextResponse } from "next/server";
import { getExplorerSummary } from "@/services/explorer";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const q = sp.get("q") || undefined;
    const b2bOnly = sp.get("b2bOnly") === "true";
    const source = sp.get("source") || "all";

    const summary = await getExplorerSummary({ q, b2bOnly, source });
    return NextResponse.json(summary);
  } catch (err) {
    console.error("[EXPLORE_SUMMARY_ERROR]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load explorer summary" },
      { status: 500 }
    );
  }
}
