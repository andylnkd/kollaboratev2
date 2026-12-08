import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createDealWithContract } from "@/services/operations";
import { repo } from "@/db/repository";
import { requireOperatorApi } from "@/lib/auth";

const createDealSchema = z.object({
  campaignId: z.string().min(1),
  voiceId: z.string().min(1),
  deliverableFormat: z.string().min(3),
  deliverableDetails: z.string().min(5),
  publishDeadline: z.string().min(4),
  baseFeeCents: z.number().int().nonnegative(),
  performanceBonusCents: z.number().int().nonnegative().optional(),
  performanceMetric: z.string().optional(),
  paymentTerms: z.string().optional(),
  usageRightsGranted: z.boolean().optional(),
  usageRightsScope: z.string().optional(),
  factualReviewHours: z.number().int().positive().optional(),
  minimumLiveMonths: z.number().int().positive().optional(),
  destinationUrl: z.string().optional(),
  brandContactEmail: z.string().email().optional(),
});

export async function GET(req: NextRequest) {
  const authCheck = await requireOperatorApi(req);
  if (!authCheck.ok) return authCheck.response;

  const campaignId = req.nextUrl.searchParams.get("campaignId") || undefined;
  const deals = await repo.listDeals(campaignId);
  return NextResponse.json({ deals });
}

export async function POST(req: NextRequest) {
  const authCheck = await requireOperatorApi(req);
  if (!authCheck.ok) return authCheck.response;

  try {
    const body = await req.json();
    const parsed = createDealSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid deal fields", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const deal = await createDealWithContract({
      ...parsed.data,
      reqOrigin: req.nextUrl.origin,
    });

    return NextResponse.json({ deal }, { status: 201 });
  } catch (err) {
    console.error("[DEALS_POST_ERROR]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create deal" },
      { status: 500 }
    );
  }
}
