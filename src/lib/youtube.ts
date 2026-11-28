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
