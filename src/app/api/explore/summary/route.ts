import { NextRequest, NextResponse } from "next/server";
import { requireOperatorApi } from "@/lib/auth";
import { getExplorerSummary } from "@/services/explorer";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const authCheck = await requireOperatorApi(req);
  if (!authCheck.ok) return authCheck.response;

  try {
    const sp = req.nextUrl.searchParams;
    const q = sp.get("q")?.trim() || undefined;
    const b2bOnly = sp.get("b2bOnly") === "true";
    const source = sp.get("source") || "all";
    const liveOnly = sp.get("liveOnly") === "true";

    const summary = await getExplorerSummary({ q, b2bOnly, source, liveOnly });
    return NextResponse.json(summary);
  } catch (err) {
    console.error("[EXPLORE_SUMMARY_ERROR]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load explorer summary" },
      { status: 500 }
    );
  }
}
