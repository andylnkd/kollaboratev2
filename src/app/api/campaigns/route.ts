import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { repo } from "@/db/repository";
import { requireOperatorApi } from "@/lib/auth";
import { computeCampaignRoi } from "@/services/operations";
import { makeId, makeToken, normalizeUrl } from "@/lib/utils";

const createSchema = z.object({
  companyId: z.number().int().positive().nullable().optional(),
  brandName: z.string().min(2),
  brandUrl: z.string().min(3),
  industry: z.string().min(2),
  productSummary: z.string().min(10),
  targetBuyer: z.string().min(5),
  pitchStyle: z.string().min(5),
  ctaGoal: z.string().min(3),
  doSay: z.array(z.string()).default([]),
  neverSay: z.array(z.string()).default([]),
  budgetCents: z.number().int().positive().default(500000),
});

export async function GET(req: NextRequest) {
  const authCheck = await requireOperatorApi(req);
  if (!authCheck.ok) return authCheck.response;

  try {
    const campaigns = await repo.listCampaigns();
    const allDeals = await repo.listDeals();
    const enriched = campaigns.map((c) => {
      const cDeals = allDeals.filter((d) => d.campaignId === c.id);
      return {
        ...c,
        roi: computeCampaignRoi(cDeals),
        dealsCount: cDeals.length,
      };
    });
    return NextResponse.json({ campaigns: enriched });
  } catch (err) {
    console.error("[CAMPAIGNS_GET_ERROR]", err);
    return NextResponse.json({ error: "Failed to load campaigns" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const authCheck = await requireOperatorApi(req);
  if (!authCheck.ok) return authCheck.response;

  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid campaign details", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const campaign = await repo.createCampaign({
      id: makeId("cmp"),
      clientToken: makeToken("client", parsed.data.brandName),
      companyId: parsed.data.companyId ?? null,
      brandName: parsed.data.brandName.trim(),
      brandUrl: normalizeUrl(parsed.data.brandUrl),
      industry: parsed.data.industry.trim(),
      productSummary: parsed.data.productSummary.trim(),
      targetBuyer: parsed.data.targetBuyer.trim(),
      pitchStyle: parsed.data.pitchStyle.trim(),
      ctaGoal: parsed.data.ctaGoal.trim(),
      doSay: parsed.data.doSay.filter(Boolean),
      neverSay: parsed.data.neverSay.filter(Boolean),
      budgetCents: parsed.data.budgetCents,
      status: "active",
    });

    return NextResponse.json({ campaign }, { status: 201 });
  } catch (err) {
    console.error("[CAMPAIGNS_POST_ERROR]", err);
    return NextResponse.json({ error: "Failed to create campaign" }, { status: 500 });
  }
}
