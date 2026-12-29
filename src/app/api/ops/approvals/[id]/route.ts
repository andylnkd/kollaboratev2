import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOperatorApi } from "@/lib/auth";
import { resolveApprovalItem, updateApprovalOutcome } from "@/services/agents";

export const dynamic = "force-dynamic";

const resolveSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("resolve"),
    decision: z.enum(["approved", "edited_approved", "rejected"]),
    editedPayload: z.record(z.string(), z.unknown()).optional(),
    rejectionReason: z.string().optional(),
  }),
  z.object({
    mode: z.literal("outcome"),
    outcomeStage: z.enum(["none", "sent", "replied", "meeting_booked", "pilot_signed"]),
    createCampaignOnYes: z.boolean().optional(),
  }),
]);

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authCheck = await requireOperatorApi(req);
  if (!authCheck.ok) return authCheck.response;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = resolveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid decision payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (parsed.data.mode === "outcome") {
      const out = await updateApprovalOutcome({
        approvalId: id,
        outcomeStage: parsed.data.outcomeStage,
        createCampaignOnYes: parsed.data.createCampaignOnYes,
      });
      return NextResponse.json(out);
    }

    const result = await resolveApprovalItem({
      approvalId: id,
      decision: parsed.data.decision,
      editedPayload: parsed.data.editedPayload,
      rejectionReason: parsed.data.rejectionReason,
      actorEmail: authCheck.viewer?.email || "operator@kollaborate.co",
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("[OPS_APPROVAL_RESOLVE_ERROR]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not resolve approval item" },
      { status: 500 }
    );
  }
}
