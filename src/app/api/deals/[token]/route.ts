import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { repo } from "@/db/repository";
import { requireOperatorApi } from "@/lib/auth";
import type { DealStage } from "@/db/schema";

const OPERATOR_ONLY_ACTIONS = new Set(["update_stage", "factual_review", "log_followup"]);

const patchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_stage"),
    stage: z.enum([
      "vetted",
      "pitched",
      "negotiating",
      "contract_sent",
      "signed",
      "draft_review",
      "scheduled",
      "live_verified",
      "paid",
    ]),
    followUpDays: z.number().int().min(1).max(60).optional(),
    followUpNote: z.string().optional(),
  }),
  z.object({
    action: z.literal("client_approval"),
    decision: z.enum(["approved", "skipped"]),
  }),
  z.object({
    action: z.literal("counter_offer"),
    note: z.string().min(4),
  }),
  z.object({
    action: z.literal("submit_draft"),
    draftUrl: z.string().min(5),
    notes: z.string().optional(),
  }),
  z.object({
    action: z.literal("factual_review"),
    decision: z.enum(["approved", "changes_requested"]),
    notes: z.string().optional(),
  }),
  z.object({
    action: z.literal("toggle_represent_me"),
    enabled: z.boolean(),
    floorRateCents: z.number().int().nonnegative().optional(),
  }),
  z.object({
    action: z.literal("log_followup"),
    note: z.string().min(2),
    nextFollowUpDays: z.number().int().min(1).max(30).default(3),
  }),
]);

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const deal = await repo.getDealByToken(token);
  if (!deal) {
    return NextResponse.json({ error: "Deal room not found" }, { status: 404 });
  }
  return NextResponse.json({ deal });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const deal = await repo.getDealByToken(token);
    if (!deal) {
      return NextResponse.json({ error: "Deal room not found" }, { status: 404 });
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid action payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    if (OPERATOR_ONLY_ACTIONS.has(data.action)) {
      const authCheck = await requireOperatorApi(req);
      if (!authCheck.ok) return authCheck.response;
    }

    const now = new Date();

    if (data.action === "update_stage") {
      const nextFollowUpAt = data.followUpDays
        ? new Date(now.getTime() + data.followUpDays * 86_400_000)
        : deal.nextFollowUpAt;
      await repo.updateDeal(deal.id, {
        stage: data.stage as DealStage,
        lastTouchAt: now,
        nextFollowUpAt,
        followUpNote: data.followUpNote ?? deal.followUpNote,
      });
      await repo.addDealEvent({
        dealId: deal.id,
        actor: "operator",
        eventType: "stage_changed",
        summary: `Stage moved to ${data.stage.replace("_", " ")}.`,
      });
    } else if (data.action === "client_approval") {
      await repo.updateDeal(deal.id, {
        clientApproval: data.decision,
        lastTouchAt: now,
      });
      await repo.addDealEvent({
        dealId: deal.id,
        actor: "client",
        eventType: "client_approval",
        summary: `Client marked ${deal.voice.name} as ${data.decision}.`,
      });
    } else if (data.action === "counter_offer") {
      await repo.updateDeal(deal.id, {
        stage: "negotiating",
        counterOfferNote: data.note.trim(),
        lastTouchAt: now,
        nextFollowUpAt: new Date(now.getTime() + 86_400_000),
        followUpNote: `Creator sent counter-offer / question: "${data.note.trim().slice(0, 120)}"`,
      });
      await repo.addDealEvent({
        dealId: deal.id,
        actor: "voice",
        eventType: "counter_offer",
        summary: `Creator requested adjustment: "${data.note.trim()}"`,
      });
    } else if (data.action === "submit_draft") {
      await repo.updateDeal(deal.id, {
        stage: "draft_review",
        draftSubmissionUrl: data.draftUrl.trim(),
        draftNotes: data.notes?.trim() || null,
        factualReviewStatus: "pending",
        lastTouchAt: now,
        nextFollowUpAt: new Date(now.getTime() + 24 * 3_600_000),
        followUpNote: `Draft uploaded — complete ${deal.contractTerms.factualReviewHours}h factual review.`,
      });
      await repo.addDealEvent({
        dealId: deal.id,
        actor: "voice",
        eventType: "draft_submitted",
        summary: `Creator submitted draft / unlisted link for factual accuracy check.`,
      });
    } else if (data.action === "factual_review") {
      const nextStage: DealStage =
        data.decision === "approved" ? "scheduled" : "draft_review";
      await repo.updateDeal(deal.id, {
        stage: nextStage,
        factualReviewStatus: data.decision,
        factualReviewNotes: data.notes?.trim() || null,
        lastTouchAt: now,
        nextFollowUpAt: new Date(now.getTime() + 3 * 86_400_000),
        followUpNote:
          data.decision === "approved"
            ? `Factual review approved — confirm publish date (${deal.contractTerms.publishDeadline}).`
            : `Requested technical clarification on draft — follow up in 48h.`,
      });
      await repo.addDealEvent({
        dealId: deal.id,
        actor: "operator",
        eventType: "factual_review",
        summary:
          data.decision === "approved"
            ? `Approved technical accuracy of draft. Cleared for publish.`
            : `Requested factual clarification: ${data.notes || ""}`,
      });
    } else if (data.action === "toggle_represent_me") {
      await repo.updateVoice(deal.voiceId, {
        representMeEnabled: data.enabled,
        floorRateCents: data.floorRateCents ?? deal.voice.floorRateCents,
      });
      await repo.addDealEvent({
        dealId: deal.id,
        actor: "voice",
        eventType: "represent_me_updated",
        summary: data.enabled
          ? `${deal.voice.name} opted into Kollaborate "Represent Me" for future vetted B2B sponsors.`
          : `${deal.voice.name} paused "Represent Me".`,
      });
    } else if (data.action === "log_followup") {
      await repo.updateDeal(deal.id, {
        lastTouchAt: now,
        nextFollowUpAt: new Date(now.getTime() + data.nextFollowUpDays * 86_400_000),
        followUpNote: data.note.trim(),
      });
      await repo.addDealEvent({
        dealId: deal.id,
        actor: "operator",
        eventType: "followup_sent",
        summary: `Follow-up logged: ${data.note.trim()}`,
      });
    }

    const updated = await repo.getDealByToken(token);
    return NextResponse.json({ deal: updated });
  } catch (err) {
    console.error("[DEAL_PATCH_ERROR]", err);
    return NextResponse.json({ error: "Failed to update deal" }, { status: 500 });
  }
}
