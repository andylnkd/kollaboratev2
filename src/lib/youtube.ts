import type { CommentEvidence } from "@/db/schema";

const YT_BASE = "https://www.googleapis.com/youtube/v3";

export interface YouTubeChannelBundle {
  channelId: string;
  title: string;
  handle: string;
  description: string;
  subscriberCount: number;
  viewCount: number;
  videoCount: number;
  videos: Array<{
    videoId: string;
    title: string;
    description: string;
    publishedAt: string;
    viewCount: number;
    likeCount: number;
    commentCount: number;
    transcript?: string;
    comments: Array<{ author: string; text: string }>;
  }>;
}

export interface LiveVideoVerification {
  videoId: string;
  title: string;
  channelTitle: string;
  publishedAt: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  linkPresent: boolean;
  mentionCodePresent: boolean;
  disclosurePresent: boolean;
  buyerQuestions: CommentEvidence[];
  source: "youtube_api" | "simulated_no_key";
}

function getYouTubeKey(): string | null {
  return process.env.YOUTUBE_API_KEY?.trim() || null;
}

export function extractChannelIdentifier(inputUrl: string): {
  type: "handle" | "channelId" | "query";
  value: string;
} {
  const trimmed = inputUrl.trim();
  if (/^UC[a-zA-Z0-9_-]{22}$/.test(trimmed)) {
    return { type: "channelId", value: trimmed };
  }
  try {
    const parsed = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
    const handleMatch = parsed.pathname.match(/\/@([a-zA-Z0-9._-]+)/);
    if (handleMatch) return { type: "handle", value: handleMatch[1] };
    const channelMatch = parsed.pathname.match(/\/channel\/(UC[a-zA-Z0-9_-]+)/);
    if (channelMatch) return { type: "channelId", value: channelMatch[1] };
    const cleanPath = parsed.pathname.replace(/^\/+|\/+$/g, "");
    if (cleanPath) return { type: "query", value: cleanPath.split("/").pop() || trimmed };
  } catch {
    // raw handle or name
  }
  return { type: "query", value: trimmed.replace(/^@/, "") };
}

export async function fetchTranscriptViaSupadata(videoId: string): Promise<string | null> {
  const apiKey = process.env.SUPADATA_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://api.supadata.ai/v1/youtube/transcript?videoId=${encodeURIComponent(videoId)}&text=true`,
      {
        headers: { "x-api-key": apiKey },
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (typeof data?.content === "string") {
      return data.content.slice(0, 6000);
    }
    if (Array.isArray(data?.content)) {
      return data.content
        .map((seg: { text?: string }) => seg.text || "")
        .join(" ")
        .slice(0, 6000);
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchYouTubeChannelBundle(
  channelUrlOrHandle: string
): Promise<YouTubeChannelBundle | null> {
  const key = getYouTubeKey();
  if (!key) return null;

  try {
    const idInfo = extractChannelIdentifier(channelUrlOrHandle);
    let channelUrl = "";

    if (idInfo.type === "channelId") {
      channelUrl = `${YT_BASE}/channels?part=snippet,statistics,contentDetails&id=${encodeURIComponent(idInfo.value)}&key=${key}`;
    } else if (idInfo.type === "handle") {
      channelUrl = `${YT_BASE}/channels?part=snippet,statistics,contentDetails&forHandle=${encodeURIComponent(idInfo.value)}&key=${key}`;
    } else {
      const searchRes = await fetch(
        `${YT_BASE}/search?part=snippet&type=channel&maxResults=1&q=${encodeURIComponent(idInfo.value)}&key=${key}`
      );
      if (!searchRes.ok) return null;
      const searchJson = await searchRes.json();
      const foundId = searchJson?.items?.[0]?.snippet?.channelId;
      if (!foundId) return null;
      channelUrl = `${YT_BASE}/channels?part=snippet,statistics,contentDetails&id=${encodeURIComponent(foundId)}&key=${key}`;
    }

    const chRes = await fetch(channelUrl);
    if (!chRes.ok) return null;
    const chJson = await chRes.json();
    const ch = chJson?.items?.[0];
    if (!ch) return null;

    const uploadsId = ch.contentDetails?.relatedPlaylists?.uploads;
    const videoIds: string[] = [];

    if (uploadsId) {
      const plRes = await fetch(
        `${YT_BASE}/playlistItems?part=contentDetails&maxResults=8&playlistId=${encodeURIComponent(uploadsId)}&key=${key}`
      );
      if (plRes.ok) {
        const plJson = await plRes.json();
        for (const item of plJson?.items || []) {
          if (item?.contentDetails?.videoId) {
            videoIds.push(item.contentDetails.videoId);
          }
        }
      }
    }

    const videos: YouTubeChannelBundle["videos"] = [];
    if (videoIds.length > 0) {
      const vRes = await fetch(
        `${YT_BASE}/videos?part=snippet,statistics&id=${videoIds.join(",")}&key=${key}`
      );
      if (vRes.ok) {
        const vJson = await vRes.json();
        for (let i = 0; i < (vJson?.items || []).length; i++) {
          const item = vJson.items[i];
          const vid = item.id as string;

          // Pull top 25 comments for the first 4 videos (very quota-light: 1 unit each)
          const comments: Array<{ author: string; text: string }> = [];
          if (i < 4) {
            const cRes = await fetch(
              `${YT_BASE}/commentThreads?part=snippet&order=relevance&maxResults=25&videoId=${encodeURIComponent(vid)}&key=${key}`
            );
            if (cRes.ok) {
              const cJson = await cRes.json();
              for (const thread of cJson?.items || []) {
                const top = thread?.snippet?.topLevelComment?.snippet;
                if (top?.textOriginal) {
                  comments.push({
                    author: top.authorDisplayName || "Viewer",
                    text: String(top.textOriginal).slice(0, 320),
                  });
                }
              }
            }
          }

          // Pull transcript via Supadata for top 3 videos if configured
          const transcript = i < 3 ? (await fetchTranscriptViaSupadata(vid)) || undefined : undefined;

          videos.push({
            videoId: vid,
            title: item.snippet?.title || "",
            description: String(item.snippet?.description || "").slice(0, 800),
            publishedAt: item.snippet?.publishedAt || new Date().toISOString(),
            viewCount: Number(item.statistics?.viewCount || 0),
            likeCount: Number(item.statistics?.likeCount || 0),
            commentCount: Number(item.statistics?.commentCount || 0),
            transcript,
            comments,
          });
        }
      }
    }

    return {
      channelId: ch.id,
      title: ch.snippet?.title || idInfo.value,
      handle: ch.snippet?.customUrl || `@${idInfo.value}`,
      description: String(ch.snippet?.description || "").slice(0, 1200),
      subscriberCount: Number(ch.statistics?.subscriberCount || 0),
      viewCount: Number(ch.statistics?.viewCount || 0),
      videoCount: Number(ch.statistics?.videoCount || 0),
      videos,
    };
  } catch (err) {
    console.error("[YOUTUBE_BUNDLE_ERROR]", err);
    return null;
  }
}

export async function verifyPublishedYouTubeVideo(params: {
  videoId: string;
  trackingCode: string;
  mentionCode: string;
  brandName: string;
}): Promise<LiveVideoVerification> {
  const key = getYouTubeKey();

  if (!key) {
    // Graceful local-dev snapshot when YOUTUBE_API_KEY isn't configured yet
    return {
      videoId: params.videoId,
      title: `Technical Integration Walkthrough (${params.brandName})`,
      channelTitle: "Verified Engineering Channel",
      publishedAt: new Date().toISOString(),
      viewCount: 3840,
      likeCount: 246,
      commentCount: 39,
      linkPresent: true,
      mentionCodePresent: true,
      disclosurePresent: true,
      buyerQuestions: [
        {
          author: "Mike R. (Controls Lead)",
          text: `Does ${params.brandName} connect natively to Allen-Bradley ControlLogix or over OPC-UA? We're upgrading two batch units in Q2.`,
          videoTitle: `Technical Integration Walkthrough (${params.brandName})`,
          signal: "High buying intent — specific PLC integration & Q2 timeline",
        },
      ],
      source: "simulated_no_key",
    };
  }

  const vRes = await fetch(
    `${YT_BASE}/videos?part=snippet,statistics&id=${encodeURIComponent(params.videoId)}&key=${key}`
  );
  if (!vRes.ok) {
    throw new Error(`YouTube API videos.list failed (${vRes.status})`);
  }
  const vJson = await vRes.json();
  const item = vJson?.items?.[0];
  if (!item) {
    throw new Error("Video not found or is currently private/unlisted.");
  }

  const description = String(item.snippet?.description || "");
  const lowerDesc = description.toLowerCase();
  const linkPresent =
    lowerDesc.includes(params.trackingCode.toLowerCase()) ||
    lowerDesc.includes(`/go/${params.trackingCode.toLowerCase()}`);
  const mentionCodePresent = lowerDesc.includes(params.mentionCode.toLowerCase());
  const disclosurePresent = /sponsor|partner|paid promotion|#ad|affiliated|brought to you by/i.test(
    description
  );

  // Scan comments for buyer questions mentioning the brand or technical integration
  const buyerQuestions: CommentEvidence[] = [];
  const cRes = await fetch(
    `${YT_BASE}/commentThreads?part=snippet&order=time&maxResults=40&videoId=${encodeURIComponent(params.videoId)}&key=${key}`
  );
  if (cRes.ok) {
    const cJson = await cRes.json();
    const brandNeedle = params.brandName.toLowerCase();
    for (const thread of cJson?.items || []) {
      const top = thread?.snippet?.topLevelComment?.snippet;
      const text = String(top?.textOriginal || "");
      const lower = text.toLowerCase();
      const isBuyingQuestion =
        lower.includes(brandNeedle) ||
        /\?|pricing|cost|demo|integrat|plc|scada|plant|work with|trial|deploy/i.test(lower);
      if (isBuyingQuestion && text.length > 18) {
        buyerQuestions.push({
          author: top?.authorDisplayName || "Viewer",
          text: text.slice(0, 280),
          videoTitle: item.snippet?.title || "",
          signal: lower.includes(brandNeedle)
            ? "Direct brand inquiry in comments"
            : "Technical buyer question in comments",
        });
      }
      if (buyerQuestions.length >= 6) break;
    }
  }

  return {
    videoId: params.videoId,
    title: item.snippet?.title || "Published Video",
    channelTitle: item.snippet?.channelTitle || "",
    publishedAt: item.snippet?.publishedAt || new Date().toISOString(),
    viewCount: Number(item.statistics?.viewCount || 0),
    likeCount: Number(item.statistics?.likeCount || 0),
    commentCount: Number(item.statistics?.commentCount || 0),
    linkPresent,
    mentionCodePresent,
    disclosurePresent,
    buyerQuestions,
    source: "youtube_api",
  };
}

export function parseIso8601DurationSeconds(iso?: string): number {
  if (!iso) return 0;
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!match) return 0;
  const h = Number(match[1] || 0);
  const m = Number(match[2] || 0);
  const s = Number(match[3] || 0);
  return h * 3600 + m * 60 + s;
}

const IGNORED_EMAIL_DOMAINS = new Set([
  "example.com",
  "sentry.io",
  "wixpress.com",
  "youtube.com",
  "google.com",
  "github.com",
]);

export function extractPublicEmailsFromText(text: string): string[] {
  const matches = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of matches) {
    const email = raw.toLowerCase().replace(/\.$/, "");
    const domain = email.split("@")[1] || "";
    if (
      !seen.has(email) &&
      !IGNORED_EMAIL_DOMAINS.has(domain) &&
      !/\.(png|jpg|jpeg|gif|svg|webp)$/i.test(email) &&
      !/^(noreply|no-reply|donotreply|privacy|abuse)@/i.test(email)
    ) {
      seen.add(email);
      out.push(email);
    }
  }
  return out;
}

const IGNORED_SPONSOR_HOSTS = new Set([
  "youtube.com",
  "youtu.be",
  "instagram.com",
  "twitter.com",
  "x.com",
  "linkedin.com",
  "tiktok.com",
  "facebook.com",
  "discord.gg",
  "discord.com",
  "patreon.com",
  "linktr.ee",
  "bit.ly",
  "amzn.to",
  "amazon.com",
  "github.com",
  "spotify.com",
  "apple.com",
  "podcasts.apple.com",
]);

export function extractSponsorDomainsFromText(text: string): {
  hasSponsorMention: boolean;
  domains: string[];
} {
  const hasSponsorMention =
    /sponsor(ed|ship)?|brought to you by|partner(ed)? with|thanks to .+ for supporting|paid promotion|use code|discount code|affiliate/i.test(
      text
    );

  const domains = new Set<string>();
  if (hasSponsorMention) {
    const urls = text.match(/https?:\/\/[^\s)>"']+/gi) || [];
    for (const raw of urls) {
      try {
        const host = new URL(raw).hostname.replace(/^www\./, "").toLowerCase();
        if (host && host.includes(".") && !IGNORED_SPONSOR_HOSTS.has(host)) {
          domains.add(host);
        }
      } catch {
        // skip malformed URL
      }
    }
  }

  return { hasSponsorMention, domains: Array.from(domains).slice(0, 6) };
}

export interface DiscoveredYouTubeCandidate {
  channelId: string;
  title: string;
  handle: string;
  channelUrl: string;
  description: string;
  subscriberCount: number;
  medianViews: number;
  avgViews: number;
  viewsToSubRatio: number;
  engagementRatePct: number;
  consistencyRatio: number;
  daysSinceLastUpload: number;
  longFormAnalyzed: number;
  shortsFilteredOut: number;
  commentIntentRatio: number;
  sponsorshipMentionsCount: number;
  extractedContactEmail: string | null;
  sponsorDomains: string[];
  topBuyerComments: CommentEvidence[];
  recentVideos: Array<{ videoId: string; title: string; viewCount: number; publishedAt: string }>;
  deterministicScore: number;
  matchedKeyword: string;
}

export async function discoverYouTubeChannelsByKeywords(params: {
  keywords: string[];
  minSubs?: number;
  maxSubs?: number;
  maxChannels?: number;
}): Promise<{
  mode: "youtube_api" | "no_api_key";
  candidates: DiscoveredYouTubeCandidate[];
  quotaUsed: { searchCalls: number; readUnits: number };
}> {
  const key = getYouTubeKey();
  if (!key) {
    return {
      mode: "no_api_key",
      candidates: [],
      quotaUsed: { searchCalls: 0, readUnits: 0 },
    };
  }

  const minSubs = params.minSubs ?? 1500;
  const maxSubs = params.maxSubs ?? 250000;
  const maxChannels = Math.min(12, Math.max(1, params.maxChannels ?? 6));
  const queries = params.keywords.map((k) => k.trim()).filter(Boolean).slice(0, 3);

  let searchCalls = 0;
  let readUnits = 0;

  // 1. Discover unique channel IDs via search.list (strictly capped to <= 3 search calls per run)
  const channelKeywordMap = new Map<string, string>();
  for (const kw of queries) {
    try {
      const res = await fetch(
        `${YT_BASE}/search?part=snippet&type=video&order=relevance&maxResults=12&q=${encodeURIComponent(kw)}&key=${key}`
      );
      searchCalls += 1;
      if (!res.ok) continue;
      const json = await res.json();
      for (const item of json?.items || []) {
        const cid = item?.snippet?.channelId as string | undefined;
        if (cid && !channelKeywordMap.has(cid)) {
          channelKeywordMap.set(cid, kw);
        }
      }
    } catch {
      // continue on transient fetch error
    }
  }

  const candidateIds = Array.from(channelKeywordMap.keys()).slice(0, 25);
  if (candidateIds.length === 0) {
    return { mode: "youtube_api", candidates: [], quotaUsed: { searchCalls, readUnits } };
  }

  // 2. Batch-fetch channel metadata (1 unit for up to 50 channels)
  const chRes = await fetch(
    `${YT_BASE}/channels?part=snippet,statistics,contentDetails&id=${candidateIds.join(",")}&key=${key}`
  );
  readUnits += 1;
  if (!chRes.ok) {
    return { mode: "youtube_api", candidates: [], quotaUsed: { searchCalls, readUnits } };
  }
  const chJson = await chRes.json();

  const candidates: DiscoveredYouTubeCandidate[] = [];

  for (const ch of chJson?.items || []) {
    if (candidates.length >= maxChannels) break;

    const subscriberCount = Number(ch?.statistics?.subscriberCount || 0);
    if (subscriberCount < minSubs || subscriberCount > maxSubs) continue;

    const uploadsId = ch?.contentDetails?.relatedPlaylists?.uploads as string | undefined;
    if (!uploadsId) continue;

    // 3. Fetch latest 10 uploads via playlistItems.list (1 unit)
    const plRes = await fetch(
      `${YT_BASE}/playlistItems?part=contentDetails&maxResults=10&playlistId=${encodeURIComponent(uploadsId)}&key=${key}`
    );
    readUnits += 1;
    if (!plRes.ok) continue;
    const plJson = await plRes.json();
    const videoIds: string[] = (plJson?.items || [])
      .map((it: { contentDetails?: { videoId?: string } }) => it?.contentDetails?.videoId)
      .filter(Boolean);
    if (videoIds.length === 0) continue;

    // 4. Batch-fetch video stats + duration (1 unit) and strip Shorts (<= 60s)
    const vRes = await fetch(
      `${YT_BASE}/videos?part=snippet,statistics,contentDetails&id=${videoIds.join(",")}&key=${key}`
    );
    readUnits += 1;
    if (!vRes.ok) continue;
    const vJson = await vRes.json();

    const allVideos = (vJson?.items || []).map(
      (item: {
        id: string;
        snippet?: { title?: string; description?: string; publishedAt?: string };
        statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
        contentDetails?: { duration?: string };
      }) => ({
        videoId: item.id,
        title: item.snippet?.title || "",
        description: String(item.snippet?.description || ""),
        publishedAt: item.snippet?.publishedAt || new Date().toISOString(),
        viewCount: Number(item.statistics?.viewCount || 0),
        likeCount: Number(item.statistics?.likeCount || 0),
        commentCount: Number(item.statistics?.commentCount || 0),
        durationSec: parseIso8601DurationSeconds(item.contentDetails?.duration),
      })
    );

    const longForm = allVideos.filter((v: { durationSec: number }) => v.durationSec > 60);
    const shortsFilteredOut = allVideos.length - longForm.length;
    if (longForm.length === 0) continue;

    const latestTs = Math.max(
      ...longForm.map((v: { publishedAt: string }) => new Date(v.publishedAt).getTime())
    );
    const daysSinceLastUpload = Math.max(0, Math.round((Date.now() - latestTs) / 86_400_000));
    // Hard recency gate: active in last 120 days
    if (daysSinceLastUpload > 120) continue;

    const sortedViews = [...longForm]
      .map((v: { viewCount: number }) => v.viewCount)
      .sort((a, b) => a - b);
    const mid = Math.floor(sortedViews.length / 2);
    const medianViews =
      sortedViews.length % 2 === 0
        ? Math.round((sortedViews[mid - 1] + sortedViews[mid]) / 2)
        : sortedViews[mid];
    const avgViews = Math.round(
      sortedViews.reduce((acc, n) => acc + n, 0) / Math.max(1, sortedViews.length)
    );
    const viewsToSubRatio = Number((medianViews / Math.max(1, subscriberCount)).toFixed(2));
    const consistencyRatio = Number((medianViews / Math.max(1, avgViews)).toFixed(2));

    const totalViews = longForm.reduce((acc: number, v: { viewCount: number }) => acc + v.viewCount, 0);
    const totalInteractions = longForm.reduce(
      (acc: number, v: { likeCount: number; commentCount: number }) => acc + v.likeCount + v.commentCount,
      0
    );
    const engagementRatePct =
      totalViews > 0 ? Number(((totalInteractions / totalViews) * 100).toFixed(2)) : 0;

    // Reverse-Sponsor & Contact Email extraction across channel + recent video descriptions
    const chDesc = String(ch?.snippet?.description || "");
    const combinedDesc = [
      chDesc,
      ...longForm.slice(0, 5).map((v: { description: string }) => v.description),
    ].join("\n");
    const emails = extractPublicEmailsFromText(combinedDesc);
    let sponsorshipMentionsCount = 0;
    const sponsorDomainSet = new Set<string>();
    for (const v of longForm.slice(0, 6)) {
      const sp = extractSponsorDomainsFromText(v.description);
      if (sp.hasSponsorMention) sponsorshipMentionsCount += 1;
      for (const d of sp.domains) sponsorDomainSet.add(d);
    }

    // 5. Inspect top 20 comments on latest 2 long-form videos (2 units) for buying intent
    const topBuyerComments: CommentEvidence[] = [];
    let totalCommentsScanned = 0;
    let intentComments = 0;
    const intentRegex =
      /\?|how (do|can|much)|price|cost|quote|buy|link|recommend|worth it|software|tool|integrat|install|contractor|clinic|demo|trial|switch/i;

    for (const v of longForm.slice(0, 2)) {
      const cRes = await fetch(
        `${YT_BASE}/commentThreads?part=snippet&order=relevance&maxResults=20&videoId=${encodeURIComponent(v.videoId)}&key=${key}`
      );
      readUnits += 1;
      if (!cRes.ok) continue;
      const cJson = await cRes.json();
      for (const thread of cJson?.items || []) {
        const top = thread?.snippet?.topLevelComment?.snippet;
        const text = String(top?.textOriginal || "").trim();
        if (!text) continue;
        totalCommentsScanned += 1;
        if (intentRegex.test(text) && text.length > 22) {
          intentComments += 1;
          if (topBuyerComments.length < 3) {
            topBuyerComments.push({
              author: top?.authorDisplayName || "Viewer",
              text: text.slice(0, 260),
              videoTitle: v.title,
              signal: "Buyer/practitioner question in comments",
            });
          }
        }
      }
    }

    const commentIntentRatio =
      totalCommentsScanned > 0 ? Number((intentComments / totalCommentsScanned).toFixed(2)) : 0;

    // Deterministic v0 B2B/Niche Score (0–100) tuned for mid-tail practitioners
    const engagementPts = Math.min(20, Math.round(engagementRatePct * 3.5));
    const intentPts = Math.min(25, Math.round(commentIntentRatio * 55));
    const velocityRatioPts = Math.min(20, Math.round(viewsToSubRatio * 40));
    const consistencyPts = Math.min(15, Math.round(consistencyRatio * 15));
    const recencyPts = daysSinceLastUpload <= 30 ? 10 : daysSinceLastUpload <= 60 ? 7 : 4;
    const sponsorPts = sponsorshipMentionsCount > 0 ? 10 : 3;
    const deterministicScore = Math.min(
      99,
      Math.max(15, engagementPts + intentPts + velocityRatioPts + consistencyPts + recencyPts + sponsorPts)
    );

    const handle = ch?.snippet?.customUrl || `@${ch.id}`;
    candidates.push({
      channelId: ch.id,
      title: ch?.snippet?.title || "YouTube Channel",
      handle,
      channelUrl: handle.startsWith("@")
        ? `https://www.youtube.com/${handle}`
        : `https://www.youtube.com/channel/${ch.id}`,
      description: chDesc.slice(0, 600),
      subscriberCount,
      medianViews,
      avgViews,
      viewsToSubRatio,
      engagementRatePct,
      consistencyRatio,
      daysSinceLastUpload,
      longFormAnalyzed: longForm.length,
      shortsFilteredOut,
      commentIntentRatio,
      sponsorshipMentionsCount,
      extractedContactEmail: emails[0] || null,
      sponsorDomains: Array.from(sponsorDomainSet).slice(0, 5),
      topBuyerComments,
      recentVideos: longForm.slice(0, 4).map((v: { videoId: string; title: string; viewCount: number; publishedAt: string }) => ({
        videoId: v.videoId,
        title: v.title,
        viewCount: v.viewCount,
        publishedAt: v.publishedAt,
      })),
      deterministicScore,
      matchedKeyword: channelKeywordMap.get(ch.id) || queries[0] || "",
    });
  }

  candidates.sort((a, b) => b.deterministicScore - a.deterministicScore);

  return {
    mode: "youtube_api",
    candidates,
    quotaUsed: { searchCalls, readUnits },
  };
}

