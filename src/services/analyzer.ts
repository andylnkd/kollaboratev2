import { generateLlmJson } from "@/lib/llm";
import { normalizeUrl } from "@/lib/utils";

export interface BrandAnalysisResult {
  brandName: string;
  brandUrl: string;
  industry: string;
  productSummary: string;
  targetBuyer: string;
  buyingTriggers: string[];
  recommendedPitchStyle: string;
  doSay: string[];
  neverSay: string[];
  suggestedVoices: Array<{
    archetype: string;
    platform: string;
    idealSubRange: string;
    whyAudienceConverts: string;
    sampleNativeAngle: string;
    estRateRange: string;
  }>;
  source: "live_llm" | "smart_preview";
}

async function fetchWebsiteText(url: string): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "KollaborateBot/2.0 (+https://kollaborate.co)",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const metaDesc = html.match(
      /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i
    );
    const bodyText = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 4500);

    return [
      titleMatch ? `TITLE: ${titleMatch[1].trim()}` : "",
      metaDesc ? `META: ${metaDesc[1].trim()}` : "",
      `CONTENT: ${bodyText}`,
    ]
      .filter(Boolean)
      .join("\n");
  } catch {
    return null;
  }
}

function deriveDomainFallback(url: string, goalHint?: string): BrandAnalysisResult {
  let host = "yourcompany.com";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    // keep default
  }
  const brandSlug = host.split(".")[0] || "Your Company";
  const brandName = brandSlug.charAt(0).toUpperCase() + brandSlug.slice(1);
  const combined = `${host} ${goalHint || ""}`.toLowerCase();

  if (/ag|farm|crop|irrigat|tractor|grain|harvest/.test(combined)) {
    return {
      brandName,
      brandUrl: url,
      industry: "Agricultural Automation & Precision Ops",
      productSummary: `${brandName} automates field telemetry, equipment orchestration, and anomaly alerts so commercial farms cut labor waste and prevent costly mid-season downtime.`,
      targetBuyer:
        "Commercial Farm Operations Managers, Agribusiness Fleet Directors, and Precision Ag Consultants managing 2,000+ acres.",
      buyingTriggers: [
        "Equipment breakdowns during planting or harvest windows",
        "Rising skilled operator labor shortages across multi-site acreage",
        "Fragmented telemetry across mixed-OEM fleets",
      ],
      recommendedPitchStyle:
        "3-minute in-cab / field walkthrough showing one concrete season bottleneck solved — zero buzzwords, direct link to a Per-Acre ROI Sheet & 15-min field demo.",
      doSay: [
        "Works alongside existing OEM machinery without voiding warranties",
        "Deployable before next planting/harvest cycle with fast payback",
      ],
      neverSay: [
        "Never promise guaranteed yield % increases independent of weather/soil",
        "Never position as replacing farm operators instead of multiplying their capacity",
      ],
      suggestedVoices: [
        {
          archetype: "Commercial Farm & Precision-Ag YouTube Operator",
          platform: "YouTube",
          idealSubRange: "8k – 40k subs",
          whyAudienceConverts:
            "Comments are practicing commercial growers comparing GPS guidance, telemetry sensors, and equipment uptime in real seasons.",
          sampleNativeAngle:
            "Show a real harvest-week bottleneck and test how fast the telemetry alert flags an anomaly before a breakdown stalls two combines.",
          estRateRange: "$900 – $1,800 + demo bonus",
        },
        {
          archetype: "AgTech Systems & Equipment Dealer Newsletter",
          platform: "Substack / Trade Newsletter",
          idealSubRange: "4k – 15k readers",
          whyAudienceConverts:
            "Read directly by agribusiness owners, agronomists, and regional equipment managers who control annual capex.",
          sampleNativeAngle:
            "250-word field case breakdown: 'How a 4,500-acre operation cut idle equipment hours 18% without replacing older tractors.'",
          estRateRange: "$650 – $1,200",
        },
        {
          archetype: "Rural Infrastructure & Heavy Equipment LinkedIn Practitioner",
          platform: "LinkedIn",
          idealSubRange: "5k – 20k followers",
          whyAudienceConverts:
            "High peer-to-peer trust among operations VPs and multi-site ag directors.",
          sampleNativeAngle:
            "Diagram post comparing manual shift checklists vs. automated anomaly alerts with link to the ROI calculator.",
          estRateRange: "$500 – $950",
        },
      ],
      source: "smart_preview",
    };
  }

  if (/construct|fleet|excavat|site|concrete|crane|contractor|civil/.test(combined)) {
    return {
      brandName,
      brandUrl: url,
      industry: "Construction Automation & Jobsite Operations",
      productSummary: `${brandName} brings real-time automation, fleet visibility, and schedule-risk alerts to commercial construction teams to eliminate rework and equipment idling.`,
      targetBuyer:
        "VPs of Operations, Fleet Managers, and Project Directors at mid-size commercial GCs and heavy civil contractors.",
      buyingTriggers: [
        "Schedule slippage and liquidated damages on active commercial jobsites",
        "Heavy equipment idle time and unlogged maintenance failures",
        "Manual field-to-office reporting delays",
      ],
      recommendedPitchStyle:
        "2.5-minute jobsite teardown contrasting manual superintendent tracking against live automated alerts — ending with a Jobsite Efficiency Audit CTA.",
      doSay: [
        "Built for rugged field conditions and mixed contractor fleets",
        "Zero-friction onboarding for superintendents — no 6-month IT rollout",
      ],
      neverSay: [
        "Never make unverified OSHA safety-compliance replacement claims",
        "Never use generic Silicon Valley AI hype language",
      ],
      suggestedVoices: [
        {
          archetype: "Heavy Civil & Construction Ops YouTuber",
          platform: "YouTube",
          idealSubRange: "6k – 35k subs",
          whyAudienceConverts:
            "Viewers are working project managers, earthmoving contractors, and fleet leads looking for proven field margins.",
          sampleNativeAngle:
            "Walk through the true daily cost of one stalled crew on a civil site and demo how live jobsite automation prevents the cascade.",
          estRateRange: "$1,000 – $1,800 + demo bonus",
        },
        {
          archetype: "ConTech & Commercial Builder Weekly Newsletter",
          platform: "Newsletter",
          idealSubRange: "5k – 18k readers",
          whyAudienceConverts:
            "Curated specifically for GC executives, estimators, and construction tech buyers.",
          sampleNativeAngle:
            "Concise technical case study with 3 concrete jobsite metrics and direct link to a 15-min walkthrough.",
          estRateRange: "$700 – $1,400",
        },
      ],
      source: "smart_preview",
    };
  }

  // Default: Industrial / Chemical / B2B Technical Automation
  return {
    brandName,
    brandUrl: url,
    industry: "Industrial Automation & B2B Technical Software",
    productSummary: `${brandName} helps technical operations teams automate high-stakes workflows, catch costly plant or system anomalies early, and prove fast operational ROI.`,
    targetBuyer:
      "Controls & Process Engineers, Reliability Directors, Plant Managers, and B2B Technical Operations Leads.",
    buyingTriggers: [
      "Unplanned downtime, alarm flooding, or manual shift firefighting",
      "Skepticism toward black-box AI tools that touch critical production systems",
      "Pressure to prove measurable payback within one quarter",
    ],
    recommendedPitchStyle:
      "3-minute technical problem walkthrough inside a real sandbox — zero marketing fluff, clear safety/integration boundaries, and a direct Engineering Demo or ROI Sheet CTA.",
    doSay: [
      "Read-only shadow deployment that respects existing plant/IT controls",
      "Measurable payback demonstrated in a short technical pilot",
      "Built for working engineers, not slide-deck executives",
    ],
    neverSay: [
      "Never claim autonomous override of safety-instrumented systems (SIS)",
      "Never cite unverified regulatory compliance or guaranteed uptime percentages",
    ],
    suggestedVoices: [
      {
        archetype: "Niche Controls / PLC Engineering YouTuber",
        platform: "YouTube",
        idealSubRange: "5k – 25k subs",
        whyAudienceConverts:
          "10k working controls & plant engineers convert 10x better than 500k generalist tech viewers. Comments show real active plant pain points.",
        sampleNativeAngle:
          "Open with a real SCADA alarm-flooding or sensor-drift scenario from their comment section, then show a 3-min read-only sandbox replay.",
        estRateRange: "$950 – $1,600 + demo bonus",
      },
      {
        archetype: "Process Reliability & Industrial AI Newsletter",
        platform: "Substack / Trade Digest",
        idealSubRange: "4k – 15k readers",
        whyAudienceConverts:
          "Read directly by plant managers, process engineers, and reliability VPs evaluating Q2/Q3 turnaround upgrades.",
        sampleNativeAngle:
          "Engineering teardown of downtime math + link to a downloadable Plant ROI Checklist.",
        estRateRange: "$650 – $1,200",
      },
      {
        archetype: "Systems Integrator & Field Automation Operator",
        platform: "YouTube / LinkedIn",
        idealSubRange: "6k – 20k audience",
        whyAudienceConverts:
          "Integrators influence software selection across 5–15 industrial client facilities each.",
        sampleNativeAngle:
          "Show how integrators deploy an anomaly layer over existing OPC-UA / Ignition tags in an afternoon.",
        estRateRange: "$800 – $1,400",
      },
    ],
    source: "smart_preview",
  };
}

export async function analyzeBrandUrl(
  rawUrl: string,
  goalHint?: string
): Promise<BrandAnalysisResult> {
  const url = normalizeUrl(rawUrl);
  const pageText = await fetchWebsiteText(url);

  const llmResult = await generateLlmJson<Omit<BrandAnalysisResult, "brandUrl" | "source">>({
    system:
      "You are Kollaborate's B2B Distribution Strategist. Given a B2B/industrial/technical company's website content and optional goal, return a sharp, jargon-free campaign strategy focused on trusted niche industry voices (5k–50k subs YouTubers, trade newsletters, practitioners) — NEVER consumer lifestyle influencers. Return strict JSON.",
    prompt: `Website URL: ${url}
Optional founder goal: ${goalHint || "Generate qualified B2B demos and pipeline"}
Crawled content:
${pageText || "(Site could not be crawled directly; infer conservatively from domain and founder goal.)"}

Return JSON with exact keys:
{
  "brandName": string,
  "industry": string,
  "productSummary": string,
  "targetBuyer": string,
  "buyingTriggers": string[] (3 items),
  "recommendedPitchStyle": string,
  "doSay": string[] (3 concrete technical truths),
  "neverSay": string[] (2-3 compliance/credibility guardrails),
  "suggestedVoices": [
    {
      "archetype": string,
      "platform": string,
      "idealSubRange": string,
      "whyAudienceConverts": string,
      "sampleNativeAngle": string,
      "estRateRange": string
    }
  ] (3 items)
}`,
  });

  if (llmResult && llmResult.brandName && Array.isArray(llmResult.suggestedVoices)) {
    return {
      ...llmResult,
      brandUrl: url,
      source: "live_llm",
    };
  }

  return deriveDomainFallback(url, goalHint);
}
