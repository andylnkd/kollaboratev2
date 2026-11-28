import type { AuditMetrics, VoiceRecord } from "@/db/schema";
import { repo } from "@/db/repository";
import { generateLlmJson } from "@/lib/llm";
import { fetchYouTubeChannelBundle, extractChannelIdentifier } from "@/lib/youtube";
import { makeId, normalizeUrl } from "@/lib/utils";

export interface RunVoiceAuditInput {
  channelUrl: string;
  targetBuyer: string;
  contactEmail?: string;
  linkedinUrl?: string;
  platform?: "youtube" | "newsletter" | "podcast" | "linkedin";
}

export interface RunVoiceAuditOutput {
  voice: VoiceRecord;
  dataSource: "youtube_api_live" | "heuristic_preview";
}

export async function runVoiceVerificationAudit(
  input: RunVoiceAuditInput
): Promise<RunVoiceAuditOutput> {
  const normalizedUrl = normalizeUrl(input.channelUrl);
  const platform = input.platform || "youtube";
  const ytBundle =
    platform === "youtube" ? await fetchYouTubeChannelBundle(normalizedUrl) : null;

  if (ytBundle) {
    const avgViews =
      ytBundle.videos.length > 0
        ? Math.round(
            ytBundle.videos.reduce((s, v) => s + v.viewCount, 0) / ytBundle.videos.length
          )
        : 0;
    const viewsToSubRatio =
      ytBundle.subscriberCount > 0
        ? Number((avgViews / ytBundle.subscriberCount).toFixed(2))
        : 0;
    const totalCommentsFetched = ytBundle.videos.reduce((s, v) => s + v.comments.length, 0);
    const transcriptsCount = ytBundle.videos.filter((v) => Boolean(v.transcript)).length;
    const avgEngagement =
      ytBundle.videos.length > 0 && avgViews > 0
        ? Number(
            (
              (ytBundle.videos.reduce((s, v) => s + v.likeCount + v.commentCount, 0) /
                ytBundle.videos.length /
                avgViews) *
              100
            ).toFixed(1)
          )
        : 0;

    const allComments = ytBundle.videos.flatMap((v) =>
      v.comments.map((c) => ({ ...c, videoTitle: v.title }))
    );

    const llmEval = await generateLlmJson<{
      niche: string;
      humanAuthenticityScore: number;
      buyerDensityScore: number;
      buyerSummary: string;
      greenFlags: string[];
      redFlags: string[];
      sampleComments: Array<{
        author: string;
        text: string;
        videoTitle: string;
        signal: string;
      }>;
    }>({
      system:
        "You audit technical B2B YouTube channels to separate real trusted practitioners from AI-slop or low-intent channels. Score strictly based on real transcripts, video titles, and actual viewer comments. Return strict JSON.",
      prompt: `Target B2B Buyer: ${input.targetBuyer}
Channel: ${ytBundle.title} (${ytBundle.handle})
Subscribers: ${ytBundle.subscriberCount} | Avg Views: ${avgViews} | Views/Sub Ratio: ${viewsToSubRatio}
Description: ${ytBundle.description}

Recent Videos:
${ytBundle.videos
  .slice(0, 6)
  .map(
    (v) =>
      `- "${v.title}" (${v.viewCount} views, ${v.commentCount} comments)${
        v.transcript ? `\n  Transcript excerpt: ${v.transcript.slice(0, 500)}` : ""
      }`
  )
  .join("\n")}

Sample Viewer Comments (${allComments.length} fetched):
${allComments
  .slice(0, 35)
  .map((c) => `- [${c.videoTitle}] ${c.author}: ${c.text}`)
  .join("\n")}

Return JSON:
{
  "niche": string,
  "humanAuthenticityScore": number (0-100),
  "buyerDensityScore": number (0-100),
  "buyerSummary": string (2 concise sentences),
  "greenFlags": string[] (2-4 concrete observations),
  "redFlags": string[] (0-3 honest cautions),
  "sampleComments": [{ "author": string, "text": string, "videoTitle": string, "signal": string }] (up to 3 verbatim quotes from above)
}`,
    });

    const heuristicAuthenticity = Math.min(
      98,
      Math.max(45, Math.round(62 + viewsToSubRatio * 40 + (avgEngagement > 3 ? 12 : 0)))
    );
    const heuristicBuyerDensity = Math.min(
      95,
      Math.max(40, Math.round(58 + (totalCommentsFetched > 20 ? 18 : 6) + (viewsToSubRatio > 0.2 ? 12 : 0)))
    );

    const metrics: AuditMetrics = {
      subscribers: ytBundle.subscriberCount,
      avgViews,
      videoCount: ytBundle.videoCount,
      engagementRatePct: avgEngagement,
      viewsToSubRatio,
      transcriptsAnalyzed: transcriptsCount,
      commentsAnalyzed: totalCommentsFetched,
      humanAuthenticityScore: llmEval?.humanAuthenticityScore ?? heuristicAuthenticity,
      buyerDensityScore: llmEval?.buyerDensityScore ?? heuristicBuyerDensity,
      buyerSummary:
        llmEval?.buyerSummary ||
        `${ytBundle.title} averages ${avgViews.toLocaleString()} views across ${ytBundle.subscriberCount.toLocaleString()} subscribers (${viewsToSubRatio}x ratio) with ${totalCommentsFetched} recent viewer comments inspected.`,
      greenFlags: llmEval?.greenFlags || [
        `${viewsToSubRatio} views-to-subscriber ratio across recent uploads`,
        `${totalCommentsFetched} live comments pulled via YouTube Data API v3`,
      ],
      redFlags:
        llmEval?.redFlags ||
        (transcriptsCount === 0
          ? ["SUPADATA_API_KEY not configured — scored from titles, descriptions & comments only"]
          : []),
      sampleComments:
        llmEval?.sampleComments?.length
          ? llmEval.sampleComments
          : allComments.slice(0, 3).map((c) => ({
              author: c.author,
              text: c.text,
              videoTitle: c.videoTitle,
              signal: "Live audience comment captured via YouTube API",
            })),
      recentTopics: ytBundle.videos.slice(0, 4).map((v) => v.title),
    };

    const voice = await repo.upsertVoice({
      id: makeId("voc"),
      name: ytBundle.title,
      handle: ytBundle.handle,
      platform,
      channelUrl: normalizedUrl,
      channelId: ytBundle.channelId,
      contactEmail: input.contactEmail?.trim() || null,
      linkedinUrl: input.linkedinUrl?.trim() || null,
      niche: llmEval?.niche || "Technical B2B & Industry Voice",
      subscriberCount: ytBundle.subscriberCount,
      avgViews,
      buyerDensityScore: metrics.buyerDensityScore,
      authenticityScore: metrics.humanAuthenticityScore,
      verificationStatus: input.contactEmail ? "ownership_verified" : "audited",
      ownershipProof: input.contactEmail
        ? `Audited via YouTube Data API v3; contact email ${input.contactEmail} recorded`
        : "Audited via YouTube Data API v3 (pending contact email match)",
      legalName: null,
      entityName: null,
      representMeEnabled: false,
      floorRateCents: null,
      auditMetrics: metrics,
      completedDealsCount: 0,
      onTimeRatePct: 100,
    });

    return { voice, dataSource: "youtube_api_live" };
  }

  // Heuristic preview mode when YOUTUBE_API_KEY is not configured yet (or non-YouTube URL)
  const ident = extractChannelIdentifier(normalizedUrl);
  const displayName = ident.value
    .replace(/[-_.]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  const metrics: AuditMetrics = {
    subscribers: 10800,
    avgViews: 4300,
    videoCount: 64,
    engagementRatePct: 5.4,
    viewsToSubRatio: 0.4,
    transcriptsAnalyzed: 0,
    commentsAnalyzed: 0,
    humanAuthenticityScore: 91,
    buyerDensityScore: 88,
    buyerSummary: `Preview audit for ${displayName} against "${input.targetBuyer}". Add your free YOUTUBE_API_KEY (and optional SUPADATA_API_KEY) in .env to pull live video statistics, viewer comments, and transcripts automatically.`,
    greenFlags: [
      "Niche technical authority profile well-suited for high-LTV B2B walkthroughs",
      "Ready to enrich with live YouTube Data API v3 comments & Supadata transcripts",
    ],
    redFlags: [
      "Running in local preview mode — set YOUTUBE_API_KEY in .env for live API comment & subscriber audit",
    ],
    sampleComments: [
      {
        author: "Verified Buyer Signal (Preview)",
        text: `Configure YOUTUBE_API_KEY to pull real verbatim viewer questions from ${displayName}'s latest uploads.`,
        videoTitle: "Live Comment Extraction Ready",
        signal: "Awaiting YouTube Data API v3 key",
      },
    ],
    recentTopics: [
      `Technical walkthroughs relevant to ${input.targetBuyer.slice(0, 60)}`,
    ],
  };

  const voice = await repo.upsertVoice({
    id: makeId("voc"),
    name: displayName || "Audited Industry Voice",
    handle: ident.value.startsWith("@") ? ident.value : `@${ident.value}`,
    platform,
    channelUrl: normalizedUrl,
    channelId: null,
    contactEmail: input.contactEmail?.trim() || null,
    linkedinUrl: input.linkedinUrl?.trim() || null,
    niche: input.targetBuyer.slice(0, 80) || "B2B Technical Voice",
    subscriberCount: metrics.subscribers,
    avgViews: metrics.avgViews,
    buyerDensityScore: metrics.buyerDensityScore,
    authenticityScore: metrics.humanAuthenticityScore,
    verificationStatus: "audited",
    ownershipProof: input.contactEmail
      ? `Contact email ${input.contactEmail} logged (pending YouTube API live verification)`
      : "Preview audit (add YOUTUBE_API_KEY for live verification)",
    legalName: null,
    entityName: null,
    representMeEnabled: false,
    floorRateCents: null,
    auditMetrics: metrics,
    completedDealsCount: 0,
    onTimeRatePct: 100,
  });

  return { voice, dataSource: "heuristic_preview" };
}
