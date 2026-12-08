import { NextRequest, NextResponse } from "next/server";
import { requireSignedInApi } from "@/lib/auth";
import { pingCompanyWebsite } from "@/services/explorer";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const authCheck = await requireSignedInApi(req);
  if (!authCheck.ok) return authCheck.response;

  try {
    const rawId = req.nextUrl.searchParams.get("id");
    const companyId = Number(rawId);
    if (!rawId || Number.isNaN(companyId) || companyId <= 0) {
      return NextResponse.json({ error: "Valid numeric company id required." }, { status: 400 });
    }

    const force = req.nextUrl.searchParams.get("force") === "true";
    const result = await pingCompanyWebsite(companyId, force);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[EXPLORE_PING_ERROR]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Liveness check failed" },
      { status: 500 }
    );
  }
}
