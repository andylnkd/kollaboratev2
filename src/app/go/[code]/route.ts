import { NextRequest, NextResponse } from "next/server";
import { repo } from "@/db/repository";
import { isLikelyBotUserAgent, sha256 } from "@/lib/utils";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const deal = await repo.getDealByTrackingCode(code);

  if (!deal) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  const ua = req.headers.get("user-agent");
  const referrer = req.headers.get("referer");
  const forwarded = req.headers.get("x-forwarded-for") || "unknown";
  const ipHash = sha256(forwarded.split(",")[0].trim());
  const isBot = isLikelyBotUserAgent(ua);

  await repo.recordClick({
    dealId: deal.id,
    trackingCode: deal.trackingCode,
    referrer,
    userAgent: ua ? ua.slice(0, 240) : null,
    ipHash,
    isBot,
  });

  try {
    const dest = new URL(deal.destinationUrl);
    dest.searchParams.set("utm_source", "kollaborate");
    dest.searchParams.set("utm_medium", deal.voice.platform);
    dest.searchParams.set("utm_campaign", deal.campaign.id);
    dest.searchParams.set("utm_content", deal.trackingCode);
    dest.searchParams.set("ref", deal.mentionCode);
    return NextResponse.redirect(dest.toString(), 302);
  } catch {
    return NextResponse.redirect(deal.destinationUrl, 302);
  }
}
