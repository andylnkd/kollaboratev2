import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { repo } from "@/db/repository";
import { verifyPublishedYouTubeVideo } from "@/lib/youtube";
import { extractYouTubeVideoId } from "@/lib/utils";

const schema = z.object({
  videoUrl: z.string().min(5).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const deal = await repo.getDealByToken(token);
    if (!deal) {
      return NextResponse.json({ error: "Deal room not found" }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const parsed = schema.safeParse(body);
    const targetUrl = parsed.success && parsed.data.videoUrl ? parsed.data.videoUrl : deal.liveVideoUrl;

    if (!targetUrl) {
      return NextResponse.json(
        { error: "Provide a published YouTube video URL to verify." },
        { status: 400 }
      );
    }

    const videoId = extractYouTubeVideoId(targetUrl);
    if (!videoId) {
      return NextResponse.json(
        { error: "Could not extract a valid YouTube video ID from that URL." },
        { status: 400 }
      );
    }

    const verification = await verifyPublishedYouTubeVideo({
      videoId,
      trackingCode: deal.trackingCode,
      mentionCode: deal.mentionCode,
      brandName: deal.campaign.brandName,
    });

    const snapshot = await repo.addVideoSnapshot({
      dealId: deal.id,
      videoId,
      viewCount: verification.viewCount,
      likeCount: verification.likeCount,
      commentCount: verification.commentCount,
      linkPresent: verification.linkPresent,
      buyerQuestions: verification.buyerQuestions,
    });

    const now = new Date();
    await repo.updateDeal(deal.id, {
      liveVideoUrl: targetUrl.trim(),
      liveVideoId: videoId,
      linkVerifiedInDescription: verification.linkPresent,
      stage: deal.stage === "paid" ? "paid" : "live_verified",
      lastTouchAt: now,
      nextFollowUpAt: new Date(now.getTime() + 7 * 86_400_000),
      followUpNote: "Day-7 video performance & comment buyer-question check.",
    });

    await repo.addDealEvent({
      dealId: deal.id,
      actor: "system",
      eventType: "video_verified",
      summary: `Queried YouTube video (${verification.viewCount.toLocaleString()} views, ${verification.commentCount} comments). Tracked link in description: ${
        verification.linkPresent ? "Verified" : "Missing"
      }. Found ${verification.buyerQuestions.length} buyer question(s) in comments.`,
    });

    const updated = await repo.getDealByToken(token);
    return NextResponse.json({
      ok: true,
      verification,
      snapshot,
      deal: updated,
    });
  } catch (err) {
    console.error("[VERIFY_VIDEO_ERROR]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to verify video" },
      { status: 500 }
    );
  }
}
