import { agentRepo } from "@/db/agent-repo";
import { repo } from "@/db/repository";
import type { ApprovalQueueRecord, OutcomeStage } from "@/db/schema";
import { sendApprovedOutreachEmail } from "@/lib/email";
import { generateLlmJsonWithMeta, type LlmTier } from "@/lib/llm";
import { makeId, makeToken, normalizeUrl } from "@/lib/utils";
import {
  discoverYouTubeChannelsByKeywords,
  extractPublicEmailsFromText,
} from "@/lib/youtube";
import {
  pingCompanyWebsite,
  searchExplorerCompanies,
  type ExplorerCompany,
} from "@/services/explorer";

export interface VerticalPreset {
  id: string;
  label: string;
  category?: string;
  companyQuery: string;
  youtubeKeywords: string[];
  targetBuyerHint: string;
}

export const VERTICAL_PRESETS: VerticalPreset[] = [
  {
    id: "industrial_automation",
    label: "Industrial Automation",
    category: "Manufacturing",
    companyQuery: "automation",
    youtubeKeywords: [
      "PLC programming tutorial",
      "SCADA vs MES",
      "industrial automation review",
    ],
    targetBuyerHint: "Plant managers, controls engineers, and operations directors",
  },
  {
    id: "ai_devtools",
    label: "AI & DevTools",
    category: "Software",
    companyQuery: "developer",
    youtubeKeywords: [
      "AI coding workflow review",
      "DevOps observability tools",
      "LLM evaluation production",
    ],
    targetBuyerHint: "Engineering VPs, CTOs, and platform engineering leads",
  },
  {
    id: "hardwood_flooring",
    label: "Hardwood Flooring",
    companyQuery: "floor",
    youtubeKeywords: [
      "hardwood floor refinishing tutorial",
      "best hardwood flooring contractor",
      "wood floor sanding tips",
    ],
    targetBuyerHint: "Commercial & residential flooring contractors, remodelers, and builders",
  },
  {
    id: "speech_therapy",
    label: "Early Child Speech Therapy",
    companyQuery: "speech",
    youtubeKeywords: [
      "toddler speech therapy exercises",
      "speech language pathologist tips",
      "early intervention speech delay",
    ],
    targetBuyerHint: "Pediatric speech clinic directors, SLPs, and parent tool buyers",
  },
];

export function resolveVerticalPreset(verticalInput: string): VerticalPreset {
  const needle = verticalInput.trim().toLowerCase();
  const match = VERTICAL_PRESETS.find(
    (p) => p.id === needle || p.label.toLowerCase() === needle
  );
  if (match) return match;

  const cleanLabel = verticalInput.trim() || "Industrial Automation";
  return {
    id: cleanLabel.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
    label: cleanLabel,
    companyQuery: cleanLabel,
    youtubeKeywords: [
      `${cleanLabel} tutorial`,
      `best ${cleanLabel} review`,
      `${cleanLabel} tips for professionals`,
    ],
    targetBuyerHint: `Decision-makers and practitioners in ${cleanLabel}`,
  };
}

/**
 * Deterministic public contact email extractor (HTTP fetch homepage + /contact).
 * $0.00 cost, safe timeout, zero LLM tokens.
 */
async function extractWebsiteContactEmail(rawUrl: string): Promise<string | null> {
  const base = normalizeUrl(rawUrl);
  const urlsToTry = [base];
  try {
    const parsed = new URL(base);
    urlsToTry.push(`${parsed.origin}/contact`, `${parsed.origin}/about`);
  } catch {
    return null;
  }

  for (const target of urlsToTry) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2800);
      const res = await fetch(target, {
        redirect: "follow",
        signal: controller.signal,
        headers: { "User-Agent": "Mozilla/5.0 (compatible; KollaborateAgent/2.0)" },
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const html = (await res.text()).slice(0, 60000);
      const emails = extractPublicEmailsFromText(html);
      if (emails.length > 0) return emails[0];
    } catch {
      // ignore unreachable page
    }
  }
  return null;
}

/**
 * AGENT 1: Select Daily Companies ($0.00 deterministic intent ranking + 15% explore slice + contact finder)
 */
export async function runCompanySelectionAgent(params: {
  vertical: string;
  category?: string;
  query?: string;
  limit?: number;
  experimentId?: string;
  trigger?: "manual" | "mcp" | "cron";
  verifyLiveAndContacts?: boolean;
}) {
  const preset = resolveVerticalPreset(params.vertical);
  const experimentId = params.experimentId?.trim() || `exp_${preset.id}_sprint1`;
  const limit = Math.min(12, Math.max(1, params.limit ?? 6));
  const trigger = params.trigger || "manual";

  const tripped = await agentRepo.isCircuitBreakerTrippedForAgent("select_daily_companies");
  if (tripped) {
    const run = await agentRepo.createRun({
      id: makeId("run"),
      agentName: "select_daily_companies",
      vertical: preset.label,
      experimentId,
      modelTier: "deterministic",
      trigger,
      status: "paused_circuit_breaker",
      itemsProcessed: 0,
      itemsEnqueued: 0,
      estCostUsdCents: 0,
      summary: "Paused automatically: 7-day human accept rate fell below 30%.",
      metadataJson: null,
    });
    return { run, enqueued: [] as ApprovalQueueRecord[] };
  }

  // Pull candidate pool from company_master (fallback to broader query if strict query is sparse)
  let pool = await searchExplorerCompanies({
    q: params.query ?? preset.companyQuery,
    category: params.category ?? preset.category ?? "all",
    b2bOnly: false,
    page: 1,
    limit: 36,
  });

  if (pool.companies.length < limit && (params.category || preset.category)) {
    pool = await searchExplorerCompanies({
      q: params.query ?? preset.companyQuery,
      category: "all",
      b2bOnly: false,
      page: 1,
      limit: 36,
    });
  }

  if (pool.companies.length < limit) {
    pool = await searchExplorerCompanies({
      category: params.category ?? preset.category ?? "all",
      b2bOnly: true,
      page: 1,
      limit: 36,
    });
  }

  // Score every company deterministically by observable intent signals
  const scored = pool.companies.map((c) => {
    let score = 35;
    const signals: string[] = [];
    if (c.sources.includes("Active Ads")) {
      score += 25;
      signals.push("Active paid ads");
    }
    if (c.sources.includes("Wellfound")) {
      score += 20;
      signals.push("Wellfound startup / hiring");
    }
    if (c.cachedPing?.isLive) {
      score += 15;
      signals.push("Verified live website");
    }
    if (c.rank && c.rank >= 80) {
      score += 10;
      signals.push(`High catalog rank (${c.rank})`);
    }
    const text = `${c.name} ${c.description || ""}`.toLowerCase();
    if (text.includes((params.query ?? preset.companyQuery).toLowerCase())) {
      score += 10;
      signals.push(`Direct "${params.query ?? preset.companyQuery}" keyword match`);
    }
    return { company: c, score: Math.min(99, score), signals };
  });

  scored.sort((a, b) => b.score - a.score);

  // Split 85% top-intent + 15% explore slice (at least 1 explore item when limit >= 4)
  const exploreCount = limit >= 4 ? Math.max(1, Math.round(limit * 0.15)) : 0;
  const topCount = limit - exploreCount;

  const picked: Array<{
    company: ExplorerCompany;
    score: number;
    signals: string[];
    selectionBand: "top_intent" | "explore";
  }> = [];
  const usedIds = new Set<number>();

  for (const row of scored) {
    if (picked.length >= topCount) break;
    const targetRef = `company:${row.company.id}`;
    if (await agentRepo.hasRecentApprovalForTarget("company_prospect", targetRef, 30)) continue;
    usedIds.add(row.company.id);
    picked.push({ ...row, selectionBand: "top_intent" });
  }

  if (exploreCount > 0) {
    const rest = scored.filter((r) => !usedIds.has(r.company.id)).reverse();
    for (const row of rest) {
      if (picked.length >= limit) break;
      const targetRef = `company:${row.company.id}`;
      if (await agentRepo.hasRecentApprovalForTarget("company_prospect", targetRef, 30)) continue;
      picked.push({ ...row, selectionBand: "explore" });
    }
  }

  const enqueued: ApprovalQueueRecord[] = [];
  const runId = makeId("run");

  for (const item of picked) {
    let ping = item.company.cachedPing ?? null;
    let contactEmail: string | null = null;

    if (params.verifyLiveAndContacts !== false) {
      try {
        ping = await pingCompanyWebsite(item.company.id);
      } catch {
        // non-fatal
      }
      if (ping?.isLive) {
        contactEmail = await extractWebsiteContactEmail(ping.finalUrl || item.company.url);
      }
    }

    const finalScore = Math.min(
      99,
      item.score + (ping?.isLive ? 8 : -15) + (contactEmail ? 7 : 0)
    );

    const record = await agentRepo.enqueueApproval({
      id: makeId("apr"),
      agentRunId: runId,
      itemType: "company_prospect",
      vertical: preset.label,
      experimentId,
      policyVersion: "deterministic_intent_v0",
      modelTier: "deterministic",
      score: Math.max(10, finalScore),
      title: item.company.name,
      subtitle: `${item.company.category} · ${item.company.url}${item.selectionBand === "explore" ? " · [15% Explore Slice]" : ""}`,
      targetRef: `company:${item.company.id}`,
      evidenceJson: {
        signals: item.signals,
        selectionBand: item.selectionBand,
        sources: item.company.sources,
        liveStatus: ping ? `${ping.statusLabel}${ping.statusCode ? ` (${ping.statusCode})` : ""}` : "Unchecked",
        pageTitle: ping?.pageTitle || null,
        contactEmail,
        description: item.company.description,
      },
      featureSnapshotJson: {
        companyId: item.company.id,
        category: item.company.category,
        hasActiveAds: item.company.sources.includes("Active Ads"),
        hasWellfound: item.company.sources.includes("Wellfound"),
        isLive: ping?.isLive ?? null,
        hasPublicEmail: Boolean(contactEmail),
        rank: item.company.rank,
        selectionBand: item.selectionBand,
      },
      proposedPayloadJson: {
        companyId: item.company.id,
        companyName: item.company.name,
        companyUrl: ping?.finalUrl || item.company.url,
        category: item.company.category,
        description: item.company.description || "",
        contactEmail: contactEmail || "",
      },
    });
    enqueued.push(record);
  }

  const run = await agentRepo.createRun({
    id: runId,
    agentName: "select_daily_companies",
    vertical: preset.label,
    experimentId,
    modelTier: "deterministic",
    trigger,
    status: "completed",
    itemsProcessed: pool.companies.length,
    itemsEnqueued: enqueued.length,
    estCostUsdCents: 0,
    summary: `Scanned ${pool.companies.length} companies in ${preset.label}; queued ${enqueued.length} (${picked.filter((p) => p.selectionBand === "explore").length} explore slice) for $0.00.`,
    metadataJson: { query: params.query ?? preset.companyQuery, category: params.category ?? preset.category ?? "all" },
  });

  return { run, enqueued };
}

/**
 * AGENT 2: Discover Underrated YouTube Voices + Reverse-Sponsor Extraction
 */
export async function runYouTubeDiscoveryAgent(params: {
  vertical: string;
  keywords?: string[];
  minSubs?: number;
  maxSubs?: number;
  maxChannels?: number;
  modelTier?: LlmTier;
  experimentId?: string;
  trigger?: "manual" | "mcp" | "cron";
}) {
  const preset = resolveVerticalPreset(params.vertical);
  const experimentId = params.experimentId?.trim() || `exp_${preset.id}_sprint1`;
  const keywords = params.keywords?.length ? params.keywords : preset.youtubeKeywords;
  const modelTier: LlmTier = params.modelTier || "deterministic";
  const trigger = params.trigger || "manual";

  const tripped = await agentRepo.isCircuitBreakerTrippedForAgent("discover_youtube_voices");
  if (tripped) {
    const run = await agentRepo.createRun({
      id: makeId("run"),
      agentName: "discover_youtube_voices",
      vertical: preset.label,
      experimentId,
      modelTier,
      trigger,
      status: "paused_circuit_breaker",
      itemsProcessed: 0,
      itemsEnqueued: 0,
      estCostUsdCents: 0,
      summary: "Paused automatically: 7-day YouTube voice accept rate fell below 30%.",
      metadataJson: null,
    });
    return { run, enqueued: [] as ApprovalQueueRecord[] };
  }

  const discovery = await discoverYouTubeChannelsByKeywords({
    keywords,
    minSubs: params.minSubs ?? 1500,
    maxSubs: params.maxSubs ?? 250000,
    maxChannels: params.maxChannels ?? 5,
  });

  const runId = makeId("run");
  const enqueued: ApprovalQueueRecord[] = [];
  let totalCostCents = 0;

  // Live YouTube API results
  if (discovery.mode === "youtube_api") {
    for (const ch of discovery.candidates) {
      const targetRef = `yt:${ch.channelId}`;
      if (await agentRepo.hasRecentApprovalForTarget("voice_qa", targetRef, 30)) continue;

      let llmVerdict: {
        buyerDensityScore: number;
        summary: string;
        isRealBuyerAudience: boolean;
      } | null = null;

      if (modelTier !== "deterministic") {
        const { data, meta } = await generateLlmJsonWithMeta<{
          buyerDensityScore: number;
          summary: string;
          isRealBuyerAudience: boolean;
        }>({
          tier: modelTier,
          maxTokens: 320,
          system:
            "You evaluate YouTube channels for real commercial buyer density in a target vertical. Separate true buyers/practitioners from hobbyists or bots. Return strict JSON.",
          prompt: `Vertical: ${preset.label} (Target Buyer: ${preset.targetBuyerHint})
Channel: ${ch.title} (${ch.handle}) · ${ch.subscriberCount} subs · ${ch.medianViews} median views
Recent Videos: ${ch.recentVideos.map((v) => `"${v.title}" (${v.viewCount} views)`).join("; ")}
Sample Comments: ${ch.topBuyerComments.map((c) => `"${c.text}"`).join(" | ") || "None captured"}
Return JSON: { "buyerDensityScore": number (0-100), "isRealBuyerAudience": boolean, "summary": string (1-2 concise sentences) }`,
        });
        totalCostCents += meta.estCostUsdCents;
        llmVerdict = data;
      }

      // Reverse-Sponsor check against company_master
      const reverseSponsorMatches: Array<{ domain: string; companyName: string; companyId: number }> = [];
      for (const dom of ch.sponsorDomains.slice(0, 3)) {
        try {
          const found = await searchExplorerCompanies({ q: dom, b2bOnly: false, page: 1, limit: 1 });
          if (found.companies[0]) {
            reverseSponsorMatches.push({
              domain: dom,
              companyName: found.companies[0].name,
              companyId: found.companies[0].id,
            });
          }
        } catch {
          // non-fatal
        }
      }

      const finalScore = llmVerdict?.buyerDensityScore ?? ch.deterministicScore;
      const record = await agentRepo.enqueueApproval({
        id: makeId("apr"),
        agentRunId: runId,
        itemType: "voice_qa",
        vertical: preset.label,
        experimentId,
        policyVersion: modelTier === "deterministic" ? "yt_v0_deterministic" : `yt_${modelTier}_v1`,
        modelTier,
        score: finalScore,
        title: ch.title,
        subtitle: `${ch.handle} · ${ch.subscriberCount.toLocaleString()} subs · ${ch.medianViews.toLocaleString()} median views`,
        targetRef,
        evidenceJson: {
          dataSource: "youtube_api_live",
          channelUrl: ch.channelUrl,
          matchedKeyword: ch.matchedKeyword,
          summary:
            llmVerdict?.summary ||
            `Active ${preset.label} channel (${ch.daysSinceLastUpload}d ago, ${ch.shortsFilteredOut} Shorts stripped, ${ch.engagementRatePct}% engagement).`,
          topBuyerComments: ch.topBuyerComments,
          recentVideos: ch.recentVideos,
          sponsorDomains: ch.sponsorDomains,
          reverseSponsorMatches,
        },
        featureSnapshotJson: {
          subscriberCount: ch.subscriberCount,
          medianViews: ch.medianViews,
          viewsToSubRatio: ch.viewsToSubRatio,
          engagementRatePct: ch.engagementRatePct,
          consistencyRatio: ch.consistencyRatio,
          daysSinceLastUpload: ch.daysSinceLastUpload,
          shortsFilteredOut: ch.shortsFilteredOut,
          commentIntentRatio: ch.commentIntentRatio,
          sponsorshipMentionsCount: ch.sponsorshipMentionsCount,
          deterministicScore: ch.deterministicScore,
        },
        proposedPayloadJson: {
          channelId: ch.channelId,
          name: ch.title,
          handle: ch.handle,
          channelUrl: ch.channelUrl,
          niche: preset.label,
          subscriberCount: ch.subscriberCount,
          avgViews: ch.medianViews,
          buyerDensityScore: finalScore,
          authenticityScore: Math.min(98, Math.max(60, ch.deterministicScore)),
          contactEmail: ch.extractedContactEmail || "",
          topBuyerComments: ch.topBuyerComments,
        },
      });
      enqueued.push(record);
    }

    const run = await agentRepo.createRun({
      id: runId,
      agentName: "discover_youtube_voices",
      vertical: preset.label,
      experimentId,
      modelTier,
      trigger,
      status: "completed",
      itemsProcessed: discovery.candidates.length,
      itemsEnqueued: enqueued.length,
      estCostUsdCents: totalCostCents,
      summary: `Live YouTube API (${discovery.quotaUsed.searchCalls} search calls, ${discovery.quotaUsed.readUnits} read units): enqueued ${enqueued.length} vetted ${preset.label} channels.`,
      metadataJson: { keywords, quotaUsed: discovery.quotaUsed },
    });

    return { run, enqueued };
  }

  // Graceful preview mode when YOUTUBE_API_KEY is not configured yet
  const slug = preset.id;
  const previewChannels = [
    {
      channelId: `preview_${slug}_1`,
      name: `${preset.label} Field Notes`,
      handle: `@${slug}_field`,
      subs: 14200,
      medianViews: 4800,
      score: 91,
      comment: `We're evaluating two vendors for our ${preset.label.toLowerCase()} workflow in Q1—which setup actually holds up in production?`,
    },
    {
      channelId: `preview_${slug}_2`,
      name: `Practical ${preset.label} Lab`,
      handle: `@practical_${slug}`,
      subs: 8400,
      medianViews: 3100,
      score: 86,
      comment: `Appreciate the honest cost breakdown. Do you have a link or checklist we can share with our team before buying?`,
    },
  ];

  for (const p of previewChannels) {
    const targetRef = `yt:${p.channelId}`;
    if (await agentRepo.hasRecentApprovalForTarget("voice_qa", targetRef, 30)) continue;
    const record = await agentRepo.enqueueApproval({
      id: makeId("apr"),
      agentRunId: runId,
      itemType: "voice_qa",
      vertical: preset.label,
      experimentId,
      policyVersion: "yt_preview_no_key",
      modelTier: "deterministic",
      score: p.score,
      title: p.name,
      subtitle: `${p.handle} · ${p.subs.toLocaleString()} subs · [Preview Mode — Add YOUTUBE_API_KEY for live scan]`,
      targetRef,
      evidenceJson: {
        dataSource: "preview_no_youtube_key",
        channelUrl: `https://www.youtube.com/${p.handle}`,
        matchedKeyword: keywords[0] || preset.label,
        summary: `Preview candidate for ${preset.label}. Add your free YOUTUBE_API_KEY to /opt/kollaboratev2/.env to pull live channels, Shorts filtering, and real Reverse-Sponsor matches.`,
        topBuyerComments: [
          {
            author: "Practitioner_Preview",
            text: p.comment,
            videoTitle: `${preset.label} Deep Dive & Buying Guide`,
            signal: "Preview buyer-intent signal",
          },
        ],
        recentVideos: [],
        sponsorDomains: [],
        reverseSponsorMatches: [],
      },
      featureSnapshotJson: {
        subscriberCount: p.subs,
        medianViews: p.medianViews,
        viewsToSubRatio: Number((p.medianViews / p.subs).toFixed(2)),
        engagementRatePct: 5.2,
        previewMode: true,
      },
      proposedPayloadJson: {
        channelId: p.channelId,
        name: p.name,
        handle: p.handle,
        channelUrl: `https://www.youtube.com/${p.handle}`,
        niche: preset.label,
        subscriberCount: p.subs,
        avgViews: p.medianViews,
        buyerDensityScore: p.score,
        authenticityScore: 90,
        contactEmail: "",
        topBuyerComments: [
          {
            author: "Practitioner_Preview",
            text: p.comment,
            videoTitle: `${preset.label} Deep Dive & Buying Guide`,
            signal: "Preview buyer-intent signal",
          },
        ],
      },
    });
    enqueued.push(record);
  }

  const run = await agentRepo.createRun({
    id: runId,
    agentName: "discover_youtube_voices",
    vertical: preset.label,
    experimentId,
    modelTier: "deterministic",
    trigger,
    status: "completed",
    itemsProcessed: previewChannels.length,
    itemsEnqueued: enqueued.length,
    estCostUsdCents: 0,
    summary: `YOUTUBE_API_KEY not set yet — queued ${enqueued.length} preview ${preset.label} candidates so you can test the QA workflow end-to-end.`,
    metadataJson: { keywords, mode: "preview_no_youtube_key" },
  });

  return { run, enqueued };
}

/**
 * AGENT 3: Demand-First Brand Outreach Drafter (Pairs Live Companies + Vetted YouTube Voices -> Approval Queue)
 */
export async function runBrandOutreachAgent(params: {
  vertical: string;
  maxDrafts?: number;
  modelTier?: LlmTier;
  experimentId?: string;
  variant?: string;
  trigger?: "manual" | "mcp" | "cron";
}) {
  const preset = resolveVerticalPreset(params.vertical);
  const experimentId = params.experimentId?.trim() || `exp_${preset.id}_sprint1`;
  const modelTier: LlmTier = params.modelTier || "deterministic";
  const variant = params.variant?.trim() || (modelTier === "deterministic" ? "template_plain_v0" : `llm_${modelTier}_v1`);
  const maxDrafts = Math.min(8, Math.max(1, params.maxDrafts ?? 4));
  const trigger = params.trigger || "manual";

  const tripped = await agentRepo.isCircuitBreakerTrippedForAgent("draft_brand_outreach");
  if (tripped) {
    const run = await agentRepo.createRun({
      id: makeId("run"),
      agentName: "draft_brand_outreach",
      vertical: preset.label,
      experimentId,
      modelTier,
      trigger,
      status: "paused_circuit_breaker",
      itemsProcessed: 0,
      itemsEnqueued: 0,
      estCostUsdCents: 0,
      summary: "Paused automatically: 7-day outreach accept rate fell below 30%.",
      metadataJson: null,
    });
    return { run, enqueued: [] as ApprovalQueueRecord[] };
  }

  // 1. Gather vetted voices (approved voices in DB, or pending voice_qa items in this vertical as evidence)
  const [allVoices, pendingVoices, companyApprovals] = await Promise.all([
    repo.listVoices(),
    agentRepo.listApprovals({ itemType: "voice_qa", status: "pending", limit: 20 }),
    agentRepo.listApprovals({ itemType: "company_prospect", status: "all", limit: 40 }),
  ]);

  const verticalVoices = allVoices.filter((v) =>
    v.niche.toLowerCase().includes(preset.label.toLowerCase().split(" ")[0])
  );
  const evidenceVoices = (verticalVoices.length > 0 ? verticalVoices : allVoices)
    .slice(0, 3)
    .map((v) => ({
      name: v.name,
      handle: v.handle,
      subscribers: v.subscriberCount,
      avgViews: v.avgViews,
      buyerDensityScore: v.buyerDensityScore,
      sampleComment: v.auditMetrics?.sampleComments?.[0]?.text || null,
    }));

  if (evidenceVoices.length === 0) {
    for (const pv of pendingVoices.slice(0, 3)) {
      const pl = pv.proposedPayloadJson as Record<string, unknown>;
      const comments = Array.isArray(pl.topBuyerComments)
        ? (pl.topBuyerComments as Array<{ text?: string }>)
        : [];
      evidenceVoices.push({
        name: String(pl.name || pv.title),
        handle: String(pl.handle || ""),
        subscribers: Number(pl.subscriberCount || 0),
        avgViews: Number(pl.avgViews || 0),
        buyerDensityScore: pv.score,
        sampleComment: comments[0]?.text || null,
      });
    }
  }

  // 2. Gather target companies (prefer approved or pending company_prospect items in this vertical; auto-select if empty)
  let targetProspects = companyApprovals.filter(
    (c) =>
      (c.status === "approved" || c.status === "edited_approved" || c.status === "pending") &&
      c.vertical.toLowerCase() === preset.label.toLowerCase()
  );

  if (targetProspects.length === 0) {
    const auto = await runCompanySelectionAgent({
      vertical: preset.label,
      limit: maxDrafts,
      experimentId,
      trigger,
      verifyLiveAndContacts: true,
    });
    targetProspects = auto.enqueued;
  }

  const runId = makeId("run");
  const enqueued: ApprovalQueueRecord[] = [];
  let totalCostCents = 0;

  for (const prospect of targetProspects) {
    if (enqueued.length >= maxDrafts) break;
    const pl = (prospect.resolvedPayloadJson || prospect.proposedPayloadJson) as Record<
      string,
      unknown
    >;
    const companyId = Number(pl.companyId || 0);
    const companyName = String(pl.companyName || prospect.title);
    const companyUrl = String(pl.companyUrl || "");
    const companyDesc = String(pl.description || "");
    const contactEmail = String(pl.contactEmail || "");
    const targetRef = `outreach:${companyId || companyName.toLowerCase()}:${experimentId}`;

    if (await agentRepo.hasRecentApprovalForTarget("outbound_email", targetRef, 30)) continue;

    const voiceBulletLines =
      evidenceVoices.length > 0
        ? evidenceVoices
            .map(
              (v) =>
                `- ${v.name} (${v.handle} · ${v.subscribers.toLocaleString()} subs · ${v.avgViews.toLocaleString()} avg views · ${v.buyerDensityScore}/100 buyer density)`
            )
            .join("\n")
        : `- Curated ${preset.label} practitioner YouTube channels (1.5k–50k subs, audited for real buyer comments)`;

    const sampleQuote =
      evidenceVoices.find((v) => v.sampleComment)?.sampleComment ||
      `Viewers actively asking for practical vendor & cost comparisons in ${preset.label}.`;

    let subject = `3 audited ${preset.label} YouTube channels for ${companyName}`;
    let body = `Hi ${companyName} team,\n\nWe audited YouTube channels where ${preset.targetBuyerHint.toLowerCase()} are actively asking buying questions in ${preset.label}.\n\nHere are ${Math.max(1, evidenceVoices.length)} channels that match ${companyName}:\n${voiceBulletLines}\n\nRecent viewer comment captured:\n"${sampleQuote}"\n\nUnlike an agency retainer, Kollaborate handles vetting, 1-page contracts, factual review, and live demo attribution in a focused 3-voice pilot.\n\nWorth sending over the full audited shortlist + expected demo math for ${companyName}?\n\nBest,\nKollaborate`;

    if (modelTier !== "deterministic") {
      const { data, meta } = await generateLlmJsonWithMeta<{
        subject: string;
        body: string;
      }>({
        tier: modelTier,
        maxTokens: 520,
        system:
          "You write ultra-concise, evidence-led B2B outreach emails (<120 words). No hype, no buzzwords, no exclamation points. Lead with concrete YouTube buyer-density proof. Return strict JSON.",
        prompt: `Company: ${companyName} (${companyUrl})
Description: ${companyDesc}
Vertical: ${preset.label} | Target Buyer: ${preset.targetBuyerHint}
Vetted YouTube Voices:\n${voiceBulletLines}
Verbatim Viewer Comment: "${sampleQuote}"
Write a crisp plain-text email offering to send the full audited shortlist for a 3-voice pilot.
Return JSON: { "subject": string, "body": string }`,
      });
      totalCostCents += meta.estCostUsdCents;
      if (data?.subject && data?.body) {
        subject = data.subject.trim();
        body = data.body.trim();
      }
    }

    const record = await agentRepo.enqueueApproval({
      id: makeId("apr"),
      agentRunId: runId,
      itemType: "outbound_email",
      vertical: preset.label,
      experimentId,
      policyVersion: variant,
      modelTier,
      score: prospect.score,
      title: `Pitch ${companyName}`,
      subtitle: `${contactEmail || "No public email yet — add before sending"} · ${preset.label} · ${variant}`,
      targetRef,
      evidenceJson: {
        companyId,
        companyName,
        companyUrl,
        matchedVoices: evidenceVoices,
        sampleQuote,
        selectionBand: (prospect.featureSnapshotJson as Record<string, unknown>)?.selectionBand || "top_intent",
      },
      featureSnapshotJson: {
        ...(prospect.featureSnapshotJson || {}),
        matchedVoiceCount: evidenceVoices.length,
        hasContactEmail: Boolean(contactEmail),
        modelTier,
        variant,
      },
      proposedPayloadJson: {
        to: contactEmail,
        subject,
        body,
        companyId,
        companyName,
        companyUrl,
        vertical: preset.label,
        targetBuyer: preset.targetBuyerHint,
        description: companyDesc,
      },
    });
    enqueued.push(record);
  }

  const run = await agentRepo.createRun({
    id: runId,
    agentName: "draft_brand_outreach",
    vertical: preset.label,
    experimentId,
    modelTier,
    trigger,
    status: "completed",
    itemsProcessed: targetProspects.length,
    itemsEnqueued: enqueued.length,
    estCostUsdCents: totalCostCents,
    summary: `Drafted ${enqueued.length} evidence-led ${preset.label} Brand emails (${variant}, ${modelTier}) into the Approval Queue — zero emails auto-sent.`,
    metadataJson: { variant, matchedVoicesCount: evidenceVoices.length },
  });

  return { run, enqueued };
}

/**
 * AGENT 4: Deal Watchdog ($0.00 deterministic exception scanner)
 */
export async function runDealWatchdogAgent(params?: { trigger?: "manual" | "mcp" | "cron" }) {
  const trigger = params?.trigger || "manual";
  const deals = await repo.listDeals();
  const now = Date.now();
  const runId = makeId("run");
  const enqueued: ApprovalQueueRecord[] = [];

  for (const deal of deals) {
    if (deal.stage === "paid") continue;
    const hoursSinceTouch = Math.round((now - new Date(deal.lastTouchAt).getTime()) / 3_600_000);
    let reason: string | null = null;
    let score = 70;

    if (deal.stage === "contract_sent" && hoursSinceTouch >= 48) {
      reason = `Contract unsigned for ${hoursSinceTouch}h — send polite Deal Room reminder.`;
      score = 92;
    } else if (deal.stage === "draft_review" && deal.factualReviewStatus === "pending") {
      reason = `Creator draft waiting for 48-hour factual accuracy sign-off.`;
      score = 95;
    } else if (deal.stage === "live_verified" && !deal.linkVerifiedInDescription) {
      reason = `Live video is missing tracked link (/go/${deal.trackingCode}) in description.`;
      score = 96;
    } else if (deal.nextFollowUpAt && new Date(deal.nextFollowUpAt).getTime() <= now) {
      reason = deal.followUpNote || `Scheduled follow-up overdue (${deal.stage.replace("_", " ")}).`;
      score = 80;
    }

    if (!reason) continue;
    const targetRef = `deal_exc:${deal.id}:${deal.stage}`;
    if (await agentRepo.hasRecentApprovalForTarget("deal_exception", targetRef, 2)) continue;

    const record = await agentRepo.enqueueApproval({
      id: makeId("apr"),
      agentRunId: runId,
      itemType: "deal_exception",
      vertical: deal.campaign.industry,
      experimentId: "ops_watchdog",
      policyVersion: "deterministic_watchdog_v0",
      modelTier: "deterministic",
      score,
      title: `${deal.campaign.brandName} × ${deal.voice.name}`,
      subtitle: `${deal.stage.replace("_", " ")} · ${reason}`,
      targetRef,
      evidenceJson: {
        dealId: deal.id,
        campaignId: deal.campaignId,
        magicToken: deal.magicToken,
        stage: deal.stage,
        hoursSinceTouch,
        reason,
      },
      featureSnapshotJson: {
        stage: deal.stage,
        hoursSinceTouch,
        linkVerified: deal.linkVerifiedInDescription,
      },
      proposedPayloadJson: {
        dealId: deal.id,
        magicToken: deal.magicToken,
        campaignId: deal.campaignId,
        note: `Operator handled watchdog alert: ${reason}`,
        nextFollowUpDays: 3,
      },
    });
    enqueued.push(record);
  }

  const run = await agentRepo.createRun({
    id: runId,
    agentName: "run_deal_watchdog",
    vertical: "All Active Deals",
    experimentId: "ops_watchdog",
    modelTier: "deterministic",
    trigger,
    status: "completed",
    itemsProcessed: deals.length,
    itemsEnqueued: enqueued.length,
    estCostUsdCents: 0,
    summary: `Inspected ${deals.length} active deals; raised ${enqueued.length} high-priority exceptions ($0.00).`,
    metadataJson: null,
  });

  return { run, enqueued };
}

function computeEditDiff(
  before: Record<string, unknown>,
  after: Record<string, unknown>
): { changedFields: string[]; editDistanceRatio: number; before: Record<string, unknown>; after: Record<string, unknown> } | null {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const changedFields: string[] = [];
  let totalChars = 0;
  let diffChars = 0;

  for (const k of keys) {
    const a = String(before[k] ?? "");
    const b = String(after[k] ?? "");
    totalChars += Math.max(a.length, b.length);
    if (a !== b) {
      changedFields.push(k);
      diffChars += Math.abs(a.length - b.length) + Math.min(a.length, b.length) * 0.35;
    }
  }

  if (changedFields.length === 0) return null;
  const ratio = totalChars > 0 ? Number(Math.min(1, diffChars / totalChars).toFixed(2)) : 0;
  return { changedFields, editDistanceRatio: ratio, before, after };
}

/**
 * Resolves a human-in-the-loop Approval Queue item, executes its authorized side-effect,
 * and writes an immutable learning row into decision_events.
 */
export async function resolveApprovalItem(params: {
  approvalId: string;
  decision: "approved" | "edited_approved" | "rejected";
  editedPayload?: Record<string, unknown>;
  rejectionReason?: string;
  actorEmail?: string | null;
}): Promise<{
  approval: ApprovalQueueRecord;
  executionNote: string;
  alreadyResolved?: boolean;
}> {
  const item = await agentRepo.getApprovalById(params.approvalId);
  if (!item) {
    throw new Error("Approval item not found.");
  }

  if (item.status !== "pending") {
    return {
      approval: item,
      executionNote: `Already resolved (${item.status.replace("_", " ")}). No duplicate action executed.`,
      alreadyResolved: true,
    };
  }

  const finalPayload =
    params.decision === "edited_approved" && params.editedPayload
      ? { ...item.proposedPayloadJson, ...params.editedPayload }
      : item.proposedPayloadJson;

  const editDiff =
    params.decision === "edited_approved"
      ? computeEditDiff(item.proposedPayloadJson, finalPayload)
      : null;

  let executionNote = "Recorded decision.";
  let outcomeStage: OutcomeStage = item.outcomeStage;

  if (params.decision !== "rejected") {
    if (item.itemType === "voice_qa") {
      const p = finalPayload as Record<string, unknown>;
      const topComments = Array.isArray(p.topBuyerComments)
        ? (p.topBuyerComments as Array<{ author: string; text: string; videoTitle: string; signal: string }>)
        : [];
      const subs = Number(p.subscriberCount || 0);
      const avgViews = Number(p.avgViews || 0);
      const score = Number(p.buyerDensityScore || item.score || 80);

      await repo.upsertVoice({
        id: makeId("voc"),
        name: String(p.name || item.title),
        handle: String(p.handle || "@voice"),
        platform: "youtube",
        channelUrl: normalizeUrl(String(p.channelUrl || "https://youtube.com")),
        channelId: p.channelId ? String(p.channelId) : null,
        contactEmail: p.contactEmail ? String(p.contactEmail).trim() : null,
        linkedinUrl: null,
        niche: String(p.niche || item.vertical),
        subscriberCount: subs,
        avgViews,
        buyerDensityScore: score,
        authenticityScore: Number(p.authenticityScore || 90),
        verificationStatus: "audited",
        ownershipProof: `Approved by Operator via Decision Inbox (${item.policyVersion})`,
        legalName: null,
        entityName: null,
        representMeEnabled: false,
        floorRateCents: null,
        auditMetrics: {
          subscribers: subs,
          avgViews,
          videoCount: 0,
          engagementRatePct: Number((item.featureSnapshotJson as Record<string, unknown>)?.engagementRatePct || 4.5),
          viewsToSubRatio: subs > 0 ? Number((avgViews / subs).toFixed(2)) : 0,
          transcriptsAnalyzed: 0,
          commentsAnalyzed: topComments.length,
          humanAuthenticityScore: Number(p.authenticityScore || 90),
          buyerDensityScore: score,
          buyerSummary: String((item.evidenceJson as Record<string, unknown>)?.summary || `Approved ${item.vertical} channel.`),
          greenFlags: [`Approved via HITL QA (${item.vertical})`],
          redFlags: [],
          sampleComments: topComments,
          recentTopics: [],
        },
        completedDealsCount: 0,
        onTimeRatePct: 100,
      });
      executionNote = `Added ${String(p.name || item.title)} to your Vetted Voices pool.`;
    } else if (item.itemType === "outbound_email") {
      const to = String(finalPayload.to || "").trim();
      const subject = String(finalPayload.subject || "").trim();
      const bodyText = String(finalPayload.body || "").trim();

      if (to && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
        const sendRes = await sendApprovedOutreachEmail({
          to,
          subject,
          bodyText,
          replyTo: params.actorEmail || undefined,
        });
        if (sendRes.mode === "resend" && sendRes.delivered) {
          outcomeStage = "sent";
          executionNote = `Email sent live to ${to} via Resend.`;
        } else if (sendRes.mode === "resend" && !sendRes.delivered) {
          throw new Error(
            `Resend delivery failed for ${to}: ${sendRes.error || "Unknown email provider error"}. Kept in pending queue so you can retry.`
          );
        } else {
          outcomeStage = "sent";
          executionNote = `Approved & logged for ${to} (add RESEND_API_KEY in .env to send live automatically).`;
        }
      } else {
        outcomeStage = "sent";
        executionNote = `Approved & logged (no recipient email entered — copy/send manually or add email).`;
      }
    } else if (item.itemType === "company_prospect") {
      executionNote = `Approved ${String(finalPayload.companyName || item.title)} for Brand outreach.`;
    } else if (item.itemType === "deal_exception") {
      const magicToken = String(finalPayload.magicToken || "");
      const deal = magicToken ? await repo.getDealByToken(magicToken) : null;
      if (deal) {
        const now = new Date();
        await repo.updateDeal(deal.id, {
          lastTouchAt: now,
          nextFollowUpAt: new Date(now.getTime() + Number(finalPayload.nextFollowUpDays || 3) * 86_400_000),
          followUpNote: String(finalPayload.note || "Operator cleared watchdog alert."),
        });
        await repo.addDealEvent({
          dealId: deal.id,
          actor: "operator",
          eventType: "watchdog_resolved",
          summary: String(finalPayload.note || "Resolved watchdog exception."),
        });
      }
      executionNote = `Cleared exception and updated deal follow-up timer.`;
    }
  } else {
    executionNote = `Rejected and logged training reason.`;
  }

  const updated = await agentRepo.updateApproval(item.id, {
    status: params.decision,
    resolvedPayloadJson: finalPayload,
    rejectionReason: params.rejectionReason?.trim() || null,
    outcomeStage,
    resolvedAt: new Date(),
  });

  await agentRepo.recordDecisionEvent({
    approvalId: item.id,
    itemType: item.itemType,
    vertical: item.vertical,
    experimentId: item.experimentId,
    policyVersion: item.policyVersion,
    decision: params.decision,
    humanEditDiffJson: editDiff,
    rejectionReason: params.rejectionReason?.trim() || null,
    outcomeStage,
    actorEmail: params.actorEmail || null,
  });

  return {
    approval: updated || item,
    executionNote,
  };
}

/**
 * Updates downstream commercial outcome on an approved/sent outreach item
 * (replied -> meeting_booked -> pilot_signed) and optionally spins up a live Campaign
 * when the Brand says YES.
 */
export async function updateApprovalOutcome(params: {
  approvalId: string;
  outcomeStage: OutcomeStage;
  createCampaignOnYes?: boolean;
}) {
  const item = await agentRepo.getApprovalById(params.approvalId);
  if (!item) throw new Error("Approval item not found.");

  const basePayload = (item.resolvedPayloadJson || item.proposedPayloadJson || {}) as Record<
    string,
    unknown
  >;
  const existingCampaignId =
    typeof basePayload.createdCampaignId === "string" && basePayload.createdCampaignId
      ? basePayload.createdCampaignId
      : null;

  let createdCampaignId: string | null = existingCampaignId;
  let updatedResolvedPayload = item.resolvedPayloadJson;

  if (
    !existingCampaignId &&
    (params.createCampaignOnYes || params.outcomeStage === "pilot_signed")
  ) {
    const brandName = String(basePayload.companyName || item.title.replace(/^Pitch\s+/i, "")).trim();
    const brandUrl = normalizeUrl(String(basePayload.companyUrl || "https://example.com"));
    const campaign = await repo.createCampaign({
      id: makeId("cmp"),
      clientToken: makeToken("client", brandName),
      companyId: basePayload.companyId ? Number(basePayload.companyId) : null,
      brandName,
      brandUrl,
      industry: String(basePayload.vertical || item.vertical),
      productSummary:
        String(basePayload.description || "").trim() ||
        `${brandName} — ${item.vertical} sponsorship pilot initiated from Operator Decision Inbox.`,
      targetBuyer: String(basePayload.targetBuyer || `Decision-makers in ${item.vertical}`),
      pitchStyle: "3-minute practical walkthrough — zero scripted hype, direct demo CTA",
      ctaGoal: "Book 15-minute qualified demo or download technical guide",
      doSay: ["Focus on real operational pain and verifiable results"],
      neverSay: ["No inflated claims or generic consumer hype"],
      budgetCents: 500000,
      status: "active",
    });
    createdCampaignId = campaign.id;
    updatedResolvedPayload = { ...basePayload, createdCampaignId: campaign.id };
  }

  const updated = await agentRepo.updateApproval(item.id, {
    outcomeStage: params.outcomeStage,
    ...(updatedResolvedPayload ? { resolvedPayloadJson: updatedResolvedPayload } : {}),
  });

  return { approval: updated || item, createdCampaignId };
}
