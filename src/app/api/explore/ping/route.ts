import { NextRequest, NextResponse } from "next/server";
import { pingCompanyWebsite } from "@/services/explorer";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const rawId = req.nextUrl.searchParams.get("id");
    const companyId = Number(rawId);
    if (!rawId || Number.isNaN(companyId) || companyId <= 0) {
      return NextResponse.json({ error: "Valid numeric company id required." }, { status: 400 });
    }

    const result = await pingCompanyWebsite(companyId);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[EXPLORE_PING_ERROR]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Liveness check failed" },
      { status: 500 }
    );
  }
}
