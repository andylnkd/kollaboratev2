import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { agentRepo } from "@/db/agent-repo";
import { requireOperatorApi } from "@/lib/auth";
import { getLlmUsageStats } from "@/lib/llm";
import {
  runBrandOutreachAgent,
  runCompanySelectionAgent,
  runDealWatchdogAgent,
  runYouTubeDiscoveryAgent,
} from "@/services/agents";

export const dynamic = "force-dynamic";

const runSchema = z.object({
  agentName: z.enum([
    "select_daily_companies",
    "discover_youtube_voices",
    "draft_brand_outreach",
    "run_deal_watchdog",
  ]),
  vertical: z.string().default("Industrial Automation"),
  experimentId: z.string().optional(),
  modelTier: z.enum(["deterministic", "fast_open", "reasoning"]).default("deterministic"),
  limit: z.number().int().min(1).max(12).optional(),
  keywords: z.array(z.string()).optional(),
  query: z.string().optional(),
  category: z.string().optional(),
  variant: z.string().optional(),
  verifyLiveAndContacts: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  const authCheck = await requireOperatorApi(req);
  if (!authCheck.ok) return authCheck.response;

  try {
    const [runs, health, scorecard, storageStatus] = await Promise.all([
      agentRepo.listRuns(40),
      agentRepo.getAgentHealthMetrics(),
      agentRepo.getExperimentScorecard(),
      agentRepo.getStorageStatus(),
    ]);
    return NextResponse.json({
      runs,
      health,
      scorecard,
      storageStatus,
      llmUsage: getLlmUsageStats(),
    });
  } catch (err) {
    console.error("[OPS_AGENTS_GET_ERROR]", err);
    return NextResponse.json({ error: "Failed to load agent telemetry" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const authCheck = await requireOperatorApi(req);
  if (!authCheck.ok) return authCheck.response;

  try {
    const body = await req.json();
    const parsed = runSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid agent run parameters", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.agentName === "select_daily_companies") {
      const result = await runCompanySelectionAgent({
        vertical: d.vertical,
        category: d.category,
        query: d.query,
        limit: d.limit ?? 6,
        experimentId: d.experimentId,
        trigger: "manual",
        verifyLiveAndContacts: d.verifyLiveAndContacts ?? true,
      });
      return NextResponse.json({ ...result, llmUsage: getLlmUsageStats() }, { status: 201 });
    }

    if (d.agentName === "discover_youtube_voices") {
      const result = await runYouTubeDiscoveryAgent({
        vertical: d.vertical,
        keywords: d.keywords,
        maxChannels: d.limit ?? 5,
        modelTier: d.modelTier,
        experimentId: d.experimentId,
        trigger: "manual",
      });
      return NextResponse.json({ ...result, llmUsage: getLlmUsageStats() }, { status: 201 });
    }

    if (d.agentName === "draft_brand_outreach") {
      const result = await runBrandOutreachAgent({
        vertical: d.vertical,
        maxDrafts: d.limit ?? 4,
        modelTier: d.modelTier,
        experimentId: d.experimentId,
        variant: d.variant,
        trigger: "manual",
      });
      return NextResponse.json({ ...result, llmUsage: getLlmUsageStats() }, { status: 201 });
    }

    const result = await runDealWatchdogAgent({ trigger: "manual" });
    return NextResponse.json({ ...result, llmUsage: getLlmUsageStats() }, { status: 201 });
  } catch (err) {
    console.error("[OPS_AGENTS_RUN_ERROR]", err);
    const message = err instanceof Error ? err.message : "Agent execution failed";
    const status = message.includes("DATABASE_URL is not configured") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
