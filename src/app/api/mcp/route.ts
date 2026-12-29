import { NextRequest, NextResponse } from "next/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { isAuthorizedMcpOrApi } from "@/lib/auth";
import { repo } from "@/db/repository";
import { analyzeBrandUrl } from "@/services/analyzer";
import { runVoiceVerificationAudit } from "@/services/verification";
import {
  computeCampaignRoi,
  computeFollowUpQueue,
  createDealWithContract,
} from "@/services/operations";
import { verifyPublishedYouTubeVideo } from "@/lib/youtube";
import { getExplorerSummary, searchExplorerCompanies } from "@/services/explorer";
import { agentRepo } from "@/db/agent-repo";
import {
  resolveApprovalItem,
  runBrandOutreachAgent,
  runCompanySelectionAgent,
  runDealWatchdogAgent,
  runYouTubeDiscoveryAgent,
} from "@/services/agents";
import { extractYouTubeVideoId, getAppUrl, makeId, makeToken, normalizeUrl } from "@/lib/utils";

function buildMcpServer(reqOrigin: string): McpServer {
  const appUrl = getAppUrl(reqOrigin);
  const server = new McpServer({
    name: "kollaborate-b2b-mcp",
    version: "2.0.0",
  });

  server.registerTool(
    "analyze_brand_url",
    {
      description:
        "Crawl a B2B or industrial startup URL and generate its target buyer ICP, specific technical pitch style, compliance guardrails, and suggested niche voice archetypes.",
      inputSchema: {
        url: z.string().describe("Company website URL (e.g. https://apexflow.industrial)"),
        goal: z.string().optional().describe("Optional goal or target buyer vertical"),
      },
    },
    async ({ url, goal }) => {
      const result = await analyzeBrandUrl(url, goal);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.registerTool(
    "audit_voice_channel",
    {
      description:
        "Run Kollaborate's Identity & Buyer-Density Audit on a YouTube channel or industry voice using YouTube Data API v3 (metrics + comments) and optional Supadata transcripts.",
      inputSchema: {
        channelUrl: z.string().describe("YouTube channel URL or @handle"),
        targetBuyer: z.string().describe("Target B2B buyer persona (e.g. Chemical plant controls engineers)"),
        contactEmail: z.string().optional().describe("Known creator contact email"),
        platform: z.enum(["youtube", "newsletter", "podcast", "linkedin"]).default("youtube"),
      },
    },
    async ({ channelUrl, targetBuyer, contactEmail, platform }) => {
      const result = await runVoiceVerificationAudit({
        channelUrl,
        targetBuyer,
        contactEmail,
        platform,
      });
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.registerTool(
    "list_campaigns",
    {
      description:
        "List all Kollaborate campaigns with live ROI metrics (views, verified clicks, demos booked, committed spend) and shareable Client Portal URLs.",
      inputSchema: {},
    },
    async () => {
      const campaigns = await repo.listCampaigns();
      const deals = await repo.listDeals();
      const payload = campaigns.map((c) => {
        const cDeals = deals.filter((d) => d.campaignId === c.id);
        return {
          id: c.id,
          brandName: c.brandName,
          industry: c.industry,
          pitchStyle: c.pitchStyle,
          clientPortalUrl: `${appUrl}/c/${c.clientToken}`,
          roi: computeCampaignRoi(cDeals),
        };
      });
      return {
        content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
      };
    }
  );

  server.registerTool(
    "create_campaign",
    {
      description:
        "Create a new B2B voice distribution campaign with specific pitch style and Do Say / Never Say technical guardrails.",
      inputSchema: {
        companyId: z.number().int().positive().optional(),
        brandName: z.string(),
        brandUrl: z.string(),
        industry: z.string(),
        productSummary: z.string(),
        targetBuyer: z.string(),
        pitchStyle: z.string(),
        ctaGoal: z.string(),
        doSay: z.array(z.string()).default([]),
        neverSay: z.array(z.string()).default([]),
        budgetCents: z.number().int().positive().default(500000),
      },
    },
    async (args) => {
      const campaign = await repo.createCampaign({
        id: makeId("cmp"),
        clientToken: makeToken("client", args.brandName),
        companyId: args.companyId ?? null,
        brandName: args.brandName,
        brandUrl: normalizeUrl(args.brandUrl),
        industry: args.industry,
        productSummary: args.productSummary,
        targetBuyer: args.targetBuyer,
        pitchStyle: args.pitchStyle,
        ctaGoal: args.ctaGoal,
        doSay: args.doSay,
        neverSay: args.neverSay,
        budgetCents: args.budgetCents,
        status: "active",
      });
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                campaign,
                clientPortalUrl: `${appUrl}/c/${campaign.clientToken}`,
                opsUrl: `${appUrl}/ops/campaigns/${campaign.id}`,
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  server.registerTool(
    "create_deal_room",
    {
      description:
        "Create a Deal Room for a vetted voice with auto-generated 1-page B2B Sponsorship Contract, native-style talking points, e-sign flow, and tracked /go/[code] redirect link.",
      inputSchema: {
        campaignId: z.string(),
        voiceId: z.string(),
        deliverableFormat: z.string(),
        deliverableDetails: z.string(),
        publishDeadline: z.string().describe("YYYY-MM-DD"),
        baseFeeCents: z.number().int().nonnegative(),
        performanceBonusCents: z.number().int().nonnegative().optional(),
        performanceMetric: z.string().optional(),
        usageRightsGranted: z.boolean().optional(),
      },
    },
    async (args) => {
      const deal = await createDealWithContract({
        ...args,
        actor: "mcp",
        reqOrigin,
      });
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                dealId: deal?.id,
                dealRoomUrl: deal ? `${appUrl}/d/${deal.magicToken}` : null,
                trackingUrl: deal ? `${appUrl}/go/${deal.trackingCode}` : null,
                mentionCode: deal?.mentionCode,
                outreachSubject: deal?.outreachSubject,
                outreachEmailDraft: deal?.outreachEmailDraft,
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  server.registerTool(
    "list_followups",
    {
      description:
        "List all overdue and due-soon operational follow-ups across campaigns (unsigned contracts, unanswered pitches, pending 48h factual reviews) with suggested follow-up drafts.",
      inputSchema: {},
    },
    async () => {
      const deals = await repo.listDeals();
      const alerts = computeFollowUpQueue(deals).map((a) => ({
        ...a,
        dealRoomUrl: `${appUrl}/d/${a.magicToken}`,
      }));
      return {
        content: [{ type: "text", text: JSON.stringify(alerts, null, 2) }],
      };
    }
  );

  server.registerTool(
    "verify_published_video",
    {
      description:
        "Query YouTube Data API v3 on a creator's published shoutout video to pull live view/like/comment counts, verify tracked description link & FTC disclosure, and surface buyer questions from comments.",
      inputSchema: {
        dealMagicToken: z.string().describe("Deal room magic token"),
        videoUrl: z.string().optional().describe("Published YouTube video URL"),
      },
    },
    async ({ dealMagicToken, videoUrl }) => {
      const deal = await repo.getDealByToken(dealMagicToken);
      if (!deal) {
        return {
          isError: true,
          content: [{ type: "text", text: "Deal not found" }],
        };
      }
      const targetUrl = videoUrl || deal.liveVideoUrl;
      if (!targetUrl) {
        return {
          isError: true,
          content: [{ type: "text", text: "No video URL provided or stored on deal" }],
        };
      }
      const videoId = extractYouTubeVideoId(targetUrl);
      if (!videoId) {
        return {
          isError: true,
          content: [{ type: "text", text: "Invalid YouTube URL" }],
        };
      }

      const verification = await verifyPublishedYouTubeVideo({
        videoId,
        trackingCode: deal.trackingCode,
        mentionCode: deal.mentionCode,
        brandName: deal.campaign.brandName,
      });

      await repo.addVideoSnapshot({
        dealId: deal.id,
        videoId,
        viewCount: verification.viewCount,
        likeCount: verification.likeCount,
        commentCount: verification.commentCount,
        linkPresent: verification.linkPresent,
        buyerQuestions: verification.buyerQuestions,
      });

      await repo.updateDeal(deal.id, {
        liveVideoUrl: targetUrl,
        liveVideoId: videoId,
        linkVerifiedInDescription: verification.linkPresent,
        stage: deal.stage === "paid" ? "paid" : "live_verified",
        lastTouchAt: new Date(),
      });

      return {
        content: [{ type: "text", text: JSON.stringify(verification, null, 2) }],
      };
    }
  );

  server.registerTool(
    "search_companies",
    {
      description:
        "Search the live 48,763-company Hetzner PostgreSQL directory (company_master) by free-text keyword, category, sub-category, B2B-only filter, or data source (Product Hunt, Wellfound, Active Ads).",
      inputSchema: {
        q: z.string().optional().describe("Free-text search across name, description, and URL"),
        category: z.string().optional().describe("Category name (e.g. Manufacturing, Agriculture, Software, Logistics)"),
        subCategory: z.string().optional().describe("Optional sub-category id (e.g. robotics, precision, ai)"),
        source: z
          .enum(["all", "producthunt", "wellfound", "facebook_ads", "app_store", "play_store"])
          .default("all"),
        b2bOnly: z.boolean().default(true),
        limit: z.number().int().min(1).max(30).default(10),
      },
    },
    async (args) => {
      const [summary, results] = await Promise.all([
        getExplorerSummary({ q: args.q, b2bOnly: args.b2bOnly, source: args.source }),
        searchExplorerCompanies({
          q: args.q,
          category: args.category,
          subCategory: args.subCategory,
          source: args.source,
          b2bOnly: args.b2bOnly,
          limit: args.limit,
          page: 1,
        }),
      ]);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                totalMatches: results.total,
                topCategories: summary.categories.slice(0, 8),
                subClusters: results.subClusters,
                companies: results.companies,
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  server.registerTool(
    "select_daily_companies",
    {
      description:
        "Deterministic ($0) intent-ranked company selector with 15% exploration slice, live website verification, and public contact email extraction. Enqueues top targets into the HITL Approval Queue.",
      inputSchema: {
        vertical: z.string().default("Industrial Automation"),
        category: z.string().optional(),
        query: z.string().optional(),
        limit: z.number().int().min(1).max(12).default(6),
        experimentId: z.string().optional(),
      },
    },
    async (args) => {
      const result = await runCompanySelectionAgent({ ...args, trigger: "mcp" });
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.registerTool(
    "discover_youtube_voices",
    {
      description:
        "Demand-led YouTube channel discovery (search.list + Shorts filter + buyer-intent comment scan + Reverse-Sponsor extraction). Uses deterministic v0 scoring or optional fast_open/reasoning model tier, enqueuing candidates into the HITL Approval Queue.",
      inputSchema: {
        vertical: z.string().default("Industrial Automation"),
        keywords: z.array(z.string()).optional(),
        maxChannels: z.number().int().min(1).max(10).default(5),
        modelTier: z.enum(["deterministic", "fast_open", "reasoning"]).default("deterministic"),
        experimentId: z.string().optional(),
      },
    },
    async (args) => {
      const result = await runYouTubeDiscoveryAgent({ ...args, trigger: "mcp" });
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.registerTool(
    "draft_brand_outreach",
    {
      description:
        "Demand-first outreach drafter pairing live target companies with up to 3 vetted YouTube channels and verbatim buyer comments. Always writes to the HITL Approval Queue (never auto-sends).",
      inputSchema: {
        vertical: z.string().default("Industrial Automation"),
        maxDrafts: z.number().int().min(1).max(8).default(4),
        modelTier: z.enum(["deterministic", "fast_open", "reasoning"]).default("deterministic"),
        experimentId: z.string().optional(),
        variant: z.string().optional(),
      },
    },
    async (args) => {
      const result = await runBrandOutreachAgent({ ...args, trigger: "mcp" });
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.registerTool(
    "run_deal_watchdog",
    {
      description:
        "Deterministic ($0) deal exception scanner checking unsigned contracts (>48h), pending factual reviews, overdue follow-ups, and missing live tracking links.",
      inputSchema: {},
    },
    async () => {
      const result = await runDealWatchdogAgent({ trigger: "mcp" });
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.registerTool(
    "list_approval_queue",
    {
      description:
        "List items waiting in the Human-in-the-Loop Approval Queue (outbound_email, voice_qa, company_prospect, deal_exception).",
      inputSchema: {
        status: z
          .enum(["pending", "approved", "edited_approved", "rejected", "executed", "all"])
          .default("pending"),
        itemType: z
          .enum(["outbound_email", "voice_qa", "company_prospect", "deal_exception", "all"])
          .default("all"),
        vertical: z.string().optional(),
      },
    },
    async (args) => {
      const approvals = await agentRepo.listApprovals(args);
      return { content: [{ type: "text", text: JSON.stringify({ approvals }, null, 2) }] };
    }
  );

  server.registerTool(
    "resolve_approval_item",
    {
      description:
        "Resolve an Approval Queue item (approved, edited_approved, or rejected with reason), executing its authorized side-effect and recording an immutable decision_events training row.",
      inputSchema: {
        approvalId: z.string(),
        decision: z.enum(["approved", "edited_approved", "rejected"]),
        editedPayload: z.record(z.string(), z.unknown()).optional(),
        rejectionReason: z.string().optional(),
      },
    },
    async (args) => {
      const result = await resolveApprovalItem(args);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );

  return server;
}

export async function GET(req: NextRequest) {
  return NextResponse.json({
    name: "kollaborate-b2b-mcp",
    version: "2.1.0",
    transport: "Streamable HTTP (JSON-RPC 2.0 POST /api/mcp)",
    endpoint: `${getAppUrl(req.nextUrl.origin)}/api/mcp`,
    tools: [
      "analyze_brand_url",
      "audit_voice_channel",
      "list_campaigns",
      "create_campaign",
      "create_deal_room",
      "list_followups",
      "verify_published_video",
      "search_companies",
      "select_daily_companies",
      "discover_youtube_voices",
      "draft_brand_outreach",
      "run_deal_watchdog",
      "list_approval_queue",
      "resolve_approval_item",
    ],
  });
}

export async function POST(req: NextRequest) {
  if (!isAuthorizedMcpOrApi(req)) {
    return NextResponse.json({ error: "Unauthorized — valid Bearer KOLLABORATE_API_KEY required" }, { status: 401 });
  }

  try {
    const server = buildMcpServer(req.nextUrl.origin);
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    await server.connect(transport);
    const response = await transport.handleRequest(req);
    return response;
  } catch (err) {
    console.error("[MCP_ERROR]", err);
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        error: { code: -32603, message: "Internal MCP Server Error" },
        id: null,
      },
      { status: 500 }
    );
  }
}
