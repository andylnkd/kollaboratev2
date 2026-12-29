import { NextRequest, NextResponse } from "next/server";
import { agentRepo } from "@/db/agent-repo";
import type { ApprovalItemType, ApprovalStatus } from "@/db/schema";
import { requireOperatorApi } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const authCheck = await requireOperatorApi(req);
  if (!authCheck.ok) return authCheck.response;

  try {
    const sp = req.nextUrl.searchParams;
    const status = (sp.get("status") || "pending") as ApprovalStatus | "all";
    const itemType = (sp.get("itemType") || "all") as ApprovalItemType | "all";
    const vertical = sp.get("vertical") || undefined;

    const approvals = await agentRepo.listApprovals({
      status,
      itemType,
      vertical,
      limit: 100,
    });
    return NextResponse.json({ approvals });
  } catch (err) {
    console.error("[OPS_APPROVALS_GET_ERROR]", err);
    return NextResponse.json({ error: "Failed to load approval queue" }, { status: 500 });
  }
}
