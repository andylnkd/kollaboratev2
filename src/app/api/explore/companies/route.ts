import { NextRequest, NextResponse } from "next/server";
import { getCurrentViewer, hasValidApiKey } from "@/lib/auth";
import { searchExplorerCompanies } from "@/services/explorer";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const q = sp.get("q")?.trim() || undefined;
    const category = sp.get("category") || "all";
    const subCategory = sp.get("sub") || "all";
    const source = sp.get("source") || "all";
    const b2bOnly = sp.get("b2bOnly") === "true";
    const liveOnly = sp.get("liveOnly") === "true";
    const requestedPage = Number(sp.get("page") || "1") || 1;
    const requestedLimit = Number(sp.get("limit") || "24") || 24;

    const apiKeyAuthorized = hasValidApiKey(req);
    const viewer = apiKeyAuthorized ? null : await getCurrentViewer();
    const isAuthed = apiKeyAuthorized || Boolean(viewer?.isAuthenticated);

    // Option A Freemium Teaser: unauthenticated visitors can browse public category page 1 (10 rows);
    // search, sub-category drilldown, source filters, Live Only, and pagination require a free sign-in.
    if (!isAuthed) {
      const wantsAdvancedQuery = Boolean(
        q || subCategory !== "all" || source !== "all" || liveOnly || requestedPage > 1
      );
      if (wantsAdvancedQuery) {
        return NextResponse.json(
          {
            error: "Create a free Brand account to search, filter, and paginate all 48,763 companies.",
            requiresAuth: true,
          },
          { status: 401 }
        );
      }
    }

    const data = await searchExplorerCompanies({
      q: isAuthed ? q : undefined,
      category,
      subCategory: isAuthed ? subCategory : "all",
      source: isAuthed ? source : "all",
      b2bOnly,
      liveOnly: isAuthed ? liveOnly : false,
      page: isAuthed ? requestedPage : 1,
      limit: isAuthed ? requestedLimit : 4,
    });

    return NextResponse.json({
      ...data,
      teaserLimited: !isAuthed,
    });
  } catch (err) {
    console.error("[EXPLORE_COMPANIES_ERROR]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to search companies" },
      { status: 500 }
    );
  }
}
