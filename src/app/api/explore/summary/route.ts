import { NextRequest, NextResponse } from "next/server";
import { getCurrentViewer, hasValidApiKey } from "@/lib/auth";
import { getExplorerSummary } from "@/services/explorer";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const q = sp.get("q")?.trim() || undefined;
    const b2bOnly = sp.get("b2bOnly") === "true";
    const source = sp.get("source") || "all";
    const liveOnly = sp.get("liveOnly") === "true";

    const isFiltered = Boolean(q || source !== "all" || liveOnly);
    if (isFiltered && !hasValidApiKey(req)) {
      const viewer = await getCurrentViewer();
      if (!viewer.isAuthenticated) {
        return NextResponse.json(
          { error: "Sign in free to search and filter across 48,763 companies.", requiresAuth: true },
          { status: 401 }
        );
      }
    }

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
