import { NextRequest, NextResponse } from "next/server";
import { searchExplorerCompanies } from "@/services/explorer";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const q = sp.get("q") || undefined;
    const category = sp.get("category") || "all";
    const subCategory = sp.get("sub") || "all";
    const source = sp.get("source") || "all";
    const b2bOnly = sp.get("b2bOnly") === "true";
    const page = Number(sp.get("page") || "1") || 1;
    const limit = Number(sp.get("limit") || "24") || 24;

    const data = await searchExplorerCompanies({
      q,
      category,
      subCategory,
      source,
      b2bOnly,
      page,
      limit,
    });

    return NextResponse.json(data);
  } catch (err) {
    console.error("[EXPLORE_COMPANIES_ERROR]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to search companies" },
      { status: 500 }
    );
  }
}
