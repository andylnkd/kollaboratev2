import type { ContractTerms, DealStage } from "@/db/schema";
import { repo, type EnrichedDeal } from "@/db/repository";
import { buildB2BContractBody } from "@/services/contracts";
import { generateLlmJson } from "@/lib/llm";
import {
  daysBetween,
  getAppUrl,
  makeId,
  makeToken,
  makeTrackingCode,
} from "@/lib/utils";

export const DEAL_STAGES: Array<{ key: DealStage; label: string }> = [
  { key: "vetted", label: "Vetted" },
  { key: "pitched", label: "Pitched" },
  { key: "negotiating", label: "Negotiating" },
  { key: "contract_sent", label: "Contract Sent" },
  { key: "signed", label: "Signed" },
  { key: "draft_review", label: "Factual Review" },
  { key: "scheduled", label: "Scheduled" },
  { key: "live_verified", label: "Live & Verified" },
  { key: "paid", label: "Paid" },
];

export interface FollowUpAlert {
  dealId: string;
  magicToken: string;
  campaignId: string;
  brandName: string;
  voiceName: string;
  stage: DealStage;
  daysSinceTouch: number;
  urgency: "overdue" | "due_soon";
  reason: string;
  suggestedFollowUp: string;
}

export function computeFollowUpQueue(deals: EnrichedDeal[]): FollowUpAlert[] {
  const now = new Date();
  const alerts: FollowUpAlert[] = [];

  for (const deal of deals) {
    if (deal.stage === "paid") continue;

    const daysSince = daysBetween(deal.lastTouchAt, now);
    const nextDue = deal.nextFollowUpAt ? new Date(deal.nextFollowUpAt) : null;
    const isPastDue = nextDue ? nextDue.getTime() <= now.getTime() : false;

    let reason = deal.followUpNote || "";
    let urgency: "overdue" | "due_soon" | null = null;
    let suggestedFollowUp = "";

    if (deal.stage === "contract_sent" && (isPastDue || daysSince >= 2)) {
      urgency = "overdue";
      reason =
        reason ||
        `Contract sent ${daysSince}d ago and still unsigned — keep momentum warm.`;
      suggestedFollowUp = `Hi ${deal.voice.name.split(" ")[0]} — quick check-in on the 1-page ${deal.campaign.brandName} agreement in your Deal Room. Let me know if you want to adjust the publish date, factual review window, or any clause before signing.`;
    } else if (deal.stage === "pitched" && (isPastDue || daysSince >= 4)) {
      urgency = "overdue";
      reason = reason || `Initial pitch sent ${daysSince}d ago with no reply.`;
      suggestedFollowUp = `Hey ${deal.voice.name.split(" ")[0]} — bumping this in case it got buried during the week. Happy to keep the integration super lightweight (${deal.contractTerms.deliverableFormat}) and respect full editorial independence. Worth a quick look?`;
    } else if (deal.stage === "draft_review" && deal.factualReviewStatus === "pending") {
      urgency = "overdue";
      reason = `Creator uploaded rough cut/draft — complete ${deal.contractTerms.factualReviewHours}h technical accuracy review.`;
      suggestedFollowUp = `Open Deal Room to approve factual accuracy or leave 1–2 concise technical corrections.`;
    } else if (deal.stage === "signed" && daysSince >= 5) {
      urgency = "due_soon";
      reason = `Contract signed ${daysSince}d ago — confirm sandbox access & rough-cut date before ${deal.contractTerms.publishDeadline}.`;
      suggestedFollowUp = `Hi ${deal.voice.name.split(" ")[0]} — checking in to make sure you have everything you need (technical specs, sandbox access, and tracked link) ahead of ${deal.contractTerms.publishDeadline}.`;
    } else if (isPastDue) {
      urgency = "due_soon";
      reason = reason || `Scheduled follow-up date reached (${daysSince}d since last touch).`;
      suggestedFollowUp = `Hi ${deal.voice.name.split(" ")[0]} — quick check-in on next steps for our ${deal.campaign.brandName} placement.`;
    }

    if (urgency) {
      alerts.push({
        dealId: deal.id,
        magicToken: deal.magicToken,
        campaignId: deal.campaignId,
        brandName: deal.campaign.brandName,
        voiceName: deal.voice.name,
        stage: deal.stage,
        daysSinceTouch: daysSince,
        urgency,
        reason,
        suggestedFollowUp,
      });
    }
  }

  return alerts.sort((a, b) => {
    if (a.urgency !== b.urgency) return a.urgency === "overdue" ? -1 : 1;
    return b.daysSinceTouch - a.daysSinceTouch;
  });
}

export function computeCampaignRoi(deals: EnrichedDeal[]) {
  let committedSpendCents = 0;
  let totalViews = 0;
  let totalVerifiedClicks = 0;
  let totalDemosBooked = 0;
  let totalConversions = 0;
  let signedCount = 0;
  let liveCount = 0;

  for (const d of deals) {
    if (
      ["signed", "draft_review", "scheduled", "live_verified", "paid"].includes(d.stage)
    ) {
      committedSpendCents +=
        d.contractTerms.baseFeeCents + d.demosBooked * d.contractTerms.performanceBonusCents;
      signedCount += 1;
    }
    if (d.stage === "live_verified" || d.stage === "paid") {
      liveCount += 1;
    }
    if (d.latestSnapshot) {
      totalViews += d.latestSnapshot.viewCount;
    }
    totalVerifiedClicks += d.verifiedClicks;
    totalDemosBooked += d.demosBooked;
    totalConversions += d.conversionsCount;
  }

  const costPerDemoCents =
    totalDemosBooked > 0 ? Math.round(committedSpendCents / totalDemosBooked) : null;
  const ctrPct =
    totalViews > 0 ? Number(((totalVerifiedClicks / totalViews) * 100).toFixed(2)) : null;

  return {
    totalDeals: deals.length,
    signedCount,
    liveCount,
    committedSpendCents,
    totalViews,
    totalVerifiedClicks,
    totalDemosBooked,
    totalConversions,
    costPerDemoCents,
    ctrPct,
  };
}

export interface CreateDealWithContractInput {
  campaignId: string;
  voiceId: string;
  deliverableFormat: string;
  deliverableDetails: string;
  publishDeadline: string;
  baseFeeCents: number;
  performanceBonusCents?: number;
  performanceMetric?: string;
  paymentTerms?: string;
  usageRightsGranted?: boolean;
  usageRightsScope?: string;
  factualReviewHours?: number;
  minimumLiveMonths?: number;
  destinationUrl?: string;
  brandContactEmail?: string;
  actor?: string;
  reqOrigin?: string;
}

export async function createDealWithContract(input: CreateDealWithContractInput) {
  const campaign = await repo.getCampaignById(input.campaignId);
  if (!campaign) throw new Error("Campaign not found");
  const voice = await repo.getVoiceById(input.voiceId);
  if (!voice) throw new Error("Voice not found");

  const trackingCode = makeTrackingCode(`${campaign.brandName.slice(0, 6)}-${voice.name.split(" ")[0]}`);
  const mentionCode = voice.name
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .slice(0, 8) || "KOLLAB";
  const magicToken = makeToken("deal", `${campaign.brandName.slice(0, 10)}-${voice.name.split(" ")[0]}`);
  const appUrl = getAppUrl(input.reqOrigin);
  const trackingUrl = `${appUrl}/go/${trackingCode}`;

  const terms: ContractTerms = {
    deliverableFormat: input.deliverableFormat,
    deliverableDetails: input.deliverableDetails,
    publishDeadline: input.publishDeadline,
    minimumLiveMonths: input.minimumLiveMonths ?? 12,
    factualReviewHours: input.factualReviewHours ?? 48,
    usageRightsGranted: input.usageRightsGranted ?? true,
    usageRightsScope:
      input.usageRightsScope ||
      "90-second clip embeddable on Sponsor website, sales decks, and organic LinkedIn",
    ftcDisclosureRequired: true,
    baseFeeCents: input.baseFeeCents,
    performanceBonusCents: input.performanceBonusCents ?? 0,
    performanceMetric: input.performanceMetric || "qualified engineering demo booked",
    paymentTerms:
      input.paymentTerms || "50% upon factual draft approval, 50% Net-7 after verified publish",
    brandLegalName: campaign.brandName,
    brandContactEmail: input.brandContactEmail || "founders@kollaborate.co",
  };

  // Generate tailored outreach + native talking points via LLM if available
  const generated = await generateLlmJson<{
    outreachSubject: string;
    outreachEmailDraft: string;
    nativeTalkingPoints: string[];
  }>({
    system:
      "You write ultra-concise, zero-fluff B2B technical sponsorship pitches and native talking points tailored to a specific working engineer/practitioner YouTuber or newsletter writer. Never sound like a marketing agency. Return strict JSON.",
    prompt: `Brand: ${campaign.brandName} (${campaign.industry})
Product: ${campaign.productSummary}
Target Buyer: ${campaign.targetBuyer}
Specific Pitch Style: ${campaign.pitchStyle}
Do Say: ${campaign.doSay.join("; ")}
Never Say: ${campaign.neverSay.join("; ")}

Voice: ${voice.name} (${voice.handle}, ${voice.subscriberCount} subs, niche: ${voice.niche})
Recent Topics: ${(voice.auditMetrics?.recentTopics || []).join("; ")}
Offer: ${terms.deliverableFormat}, Base $${terms.baseFeeCents / 100}${
      terms.performanceBonusCents > 0
        ? ` + $${terms.performanceBonusCents / 100} per ${terms.performanceMetric}`
        : ""
    }

Return JSON:
{
  "outreachSubject": string (under 65 chars),
  "outreachEmailDraft": string (4-5 crisp lines, personal, no buzzwords),
  "nativeTalkingPoints": string[] (4 concrete points in their authentic voice)
}`,
  });

  const outreachSubject =
    generated?.outreachSubject ||
    `Sponsoring a technical walkthrough for ${campaign.brandName}`;
  const outreachEmailDraft =
    generated?.outreachEmailDraft ||
    `Hi ${voice.name.split(" ")[0]} — followed your work on ${voice.niche}. We're building ${campaign.brandName} for ${campaign.targetBuyer} and would love to sponsor a ${terms.deliverableFormat} — full technical honesty, zero corporate script. Offering $${(
      terms.baseFeeCents / 100
    ).toLocaleString()} base${
      terms.performanceBonusCents > 0
        ? ` + $${terms.performanceBonusCents / 100} per ${terms.performanceMetric}`
        : ""
    }. Open to reviewing a clean 1-page brief?`;

  const nativeTalkingPoints =
    generated?.nativeTalkingPoints?.length
      ? generated.nativeTalkingPoints
      : [
          `Open with a real operational bottleneck faced by ${campaign.targetBuyer}.`,
          ...(campaign.doSay.slice(0, 2)),
          `Point interested engineers/buyers to ${campaign.ctaGoal} via ${trackingUrl} (code ${mentionCode}).`,
        ];

  const contractBody = buildB2BContractBody({
    brandName: campaign.brandName,
    voiceName: voice.name,
    channelUrl: voice.channelUrl,
    terms,
    doSay: campaign.doSay,
    neverSay: campaign.neverSay,
    trackingUrl,
    mentionCode,
  });

  const dealId = makeId("deal");
  const now = new Date();
  const nextFollowUp = new Date(now.getTime() + 3 * 86_400_000);

  await repo.createDeal({
    id: dealId,
    campaignId: campaign.id,
    voiceId: voice.id,
    magicToken,
    stage: "contract_sent",
    clientApproval: "approved",
    fitSummary: `${voice.buyerDensityScore}/100 Buyer Density — ${
      voice.auditMetrics?.buyerSummary || voice.niche
    }`,
    outreachSubject,
    outreachEmailDraft,
    nativeTalkingPoints,
    contractTerms: terms,
    contractBody,
    otpCodeHash: null,
    otpExpiresAt: null,
    otpVerifiedAt: null,
    signerAudit: null,
    counterOfferNote: null,
    draftSubmissionUrl: null,
    draftNotes: null,
    factualReviewStatus: "not_submitted",
    factualReviewNotes: null,
    liveVideoUrl: null,
    liveVideoId: null,
    linkVerifiedInDescription: false,
    trackingCode,
    destinationUrl: input.destinationUrl || campaign.brandUrl,
    mentionCode,
    lastTouchAt: now,
    nextFollowUpAt: nextFollowUp,
    followUpNote: "Follow up in 3 days if Deal Room contract is still unsigned.",
  });

  await repo.addDealEvent({
    dealId,
    actor: input.actor || "operator",
    eventType: "deal_created",
    summary: `Created Deal Room, 1-page B2B contract, and tracked link (${trackingCode}) for ${voice.name}.`,
  });

  return repo.getDealByToken(magicToken);
}
