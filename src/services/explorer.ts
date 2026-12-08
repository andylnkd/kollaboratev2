import { eq, inArray } from "drizzle-orm";
import { getDb, getPgPool } from "@/db";
import { companyPingCache } from "@/db/schema";

export const B2B_CORE_CATEGORIES = [
  "Software",
  "Information Technology",
  "Financial Services",
  "Transportation",
  "Consulting",
  "Logistics",
  "Manufacturing",
  "Agriculture",
  "Biotechnology",
  "Energy",
  "Aerospace",
  "Telecommunications",
] as const;

export interface SubCategoryDef {
  id: string;
  label: string;
  pattern: string; // Postgres case-insensitive regex (~*)
}

export const CATEGORY_SUBCLUSTERS: Record<string, SubCategoryDef[]> = {
  Manufacturing: [
    { id: "robotics", label: "Robotics & Automation", pattern: "(robot|automat|plc|scada|cnc|autonomous|machine vision)" },
    { id: "iot", label: "Industrial IoT & Sensors", pattern: "(iot|sensor|telemetry|monitoring|predictive|edge|industrial)" },
    { id: "hardware", label: "3D Printing & Hardware", pattern: "(3d print|additive|hardware|pcb|prototype|cad|fabricat)" },
    { id: "supply", label: "Supply Chain & Factory ERP", pattern: "(supply chain|erp|inventory|procurement|warehouse|factory|plant)" },
    { id: "materials", label: "Chemicals, Metals & Materials", pattern: "(chemical|material|polymer|battery|steel|semiconductor|packaging)" },
  ],
  Agriculture: [
    { id: "precision", label: "Precision Ag & Drones", pattern: "(drone|precision|satellite|imaging|autonomous|robot|sensor)" },
    { id: "farmops", label: "Farm Management & Telemetry", pattern: "(farm|crop|harvest|yield|irrigat|tractor|fleet|agronom)" },
    { id: "livestock", label: "Livestock, Dairy & Bio", pattern: "(livestock|dairy|cattle|poultry|soil|microb|seed|fertiliz)" },
    { id: "agchain", label: "Ag Marketplace & Supply Chain", pattern: "(marketplace|supply|grain|commodity|food|traceab|vertical farm)" },
  ],
  Software: [
    { id: "ai", label: "AI, LLMs & Agents", pattern: "(^|[^a-z])(ai|llm|gpt|agent|generative|machine learning|copilot)([^a-z]|$)" },
    { id: "devtools", label: "DevTools, APIs & Infra", pattern: "(developer|api|sdk|cloud|devops|github|database|kubernetes|code)" },
    { id: "ops", label: "B2B Workflow & Automation", pattern: "(workflow|automation|crm|erp|project management|operations|no-code|saas)" },
    { id: "data", label: "Analytics, BI & Data", pattern: "(analytics|dashboard|data|metrics|reporting|monitoring|observability)" },
    { id: "security", label: "Security, Identity & Compliance", pattern: "(security|cyber|auth|compliance|privacy|soc2|encryption|fraud)" },
    { id: "growth", label: "Sales, Marketing & Revenue", pattern: "(sales|marketing|outreach|lead|seo|email|newsletter|revenue)" },
  ],
  "Information Technology": [
    { id: "cyber", label: "Cybersecurity & Identity", pattern: "(security|cyber|zero trust|threat|endpoint|identity|firewall)" },
    { id: "cloud", label: "Cloud, DevOps & Infra", pattern: "(cloud|server|infrastructure|devops|network|kubernetes|data center)" },
    { id: "ai_it", label: "Enterprise AI & Automation", pattern: "(automation|artificial intelligence|machine learning|rpa|workflow|agent)" },
    { id: "itops", label: "ITSM, Support & Managed IT", pattern: "(helpdesk|itsm|managed|endpoint|asset|ticketing|enterprise)" },
  ],
  Logistics: [
    { id: "freight", label: "Freight, Trucking & Fleet", pattern: "(freight|truck|fleet|carrier|broker|dispatch|shipment|cargo)" },
    { id: "warehouse", label: "Warehouse & Fulfillment", pattern: "(warehouse|fulfillment|inventory|wms|3pl|robotics|pallet)" },
    { id: "visibility", label: "Supply Chain Visibility & Customs", pattern: "(visibility|tracking|customs|supply chain|procurement|port|container)" },
    { id: "lastmile", label: "Last-Mile & Delivery Ops", pattern: "(delivery|last-mile|courier|route|routing|dispatch)" },
  ],
  Transportation: [
    { id: "autonomous", label: "Autonomous & Robotics", pattern: "(autonomous|self-driving|lidar|robot|ev|electric vehicle|drone)" },
    { id: "fleet", label: "Fleet & Telematics", pattern: "(fleet|telematics|gps|routing|dispatch|maintenance|truck)" },
    { id: "aviation", label: "Aviation, Rail & Maritime", pattern: "(aviation|maritime|shipping|vessel|rail|aircraft|cargo)" },
    { id: "mobility", label: "Transit & Mobility", pattern: "(transit|mobility|parking|commute|rideshare|micro-mobility)" },
  ],
  Energy: [
    { id: "solar", label: "Solar, Wind & Renewables", pattern: "(solar|wind|renewable|clean energy|hydro|geothermal)" },
    { id: "grid", label: "Grid, Storage & Batteries", pattern: "(grid|battery|storage|microgrid|utility|power|inverter|ev charging)" },
    { id: "climate", label: "Carbon, ESG & Efficiency", pattern: "(carbon|emission|esg|climate|efficiency|hvac|building)" },
    { id: "oilgas", label: "Oil, Gas & Industrial Power", pattern: "(oil|gas|refin|pipeline|nuclear|turbine|industrial)" },
  ],
  Consulting: [
    { id: "tech_adv", label: "Tech, AI & Digital Advisory", pattern: "(ai|software|digital|cloud|data|automation|engineering)" },
    { id: "strategy", label: "Strategy, Growth & Ops", pattern: "(strategy|growth|operations|management|scale|transformation)" },
    { id: "design", label: "Product, Brand & Design", pattern: "(design|brand|ux|product|studio|agency|creative)" },
    { id: "finance_legal", label: "Finance, Legal & Recruiting", pattern: "(finance|tax|legal|hr|recruiting|talent|compliance)" },
  ],
  "Financial Services": [
    { id: "payments", label: "Payments, Treasury & Billing", pattern: "(payment|billing|invoice|treasury|payroll|stripe|checkout)" },
    { id: "accounting", label: "Accounting, Tax & CFO Ops", pattern: "(accounting|bookkeeping|tax|cfo|expense|audit|ledger)" },
    { id: "lending", label: "Credit, Lending & Banking", pattern: "(bank|lending|loan|credit|underwriting|mortgage|capital)" },
    { id: "wealth", label: "Investing, Crypto & Trading", pattern: "(invest|trading|wealth|portfolio|crypto|defi|stock)" },
  ],
  Aerospace: [
    { id: "drones", label: "Drones & UAV Systems", pattern: "(drone|uav|unmanned|aerial|autonomous)" },
    { id: "space", label: "Satellites & Space Tech", pattern: "(satellite|orbit|space|launch|earth observation|geospatial)" },
    { id: "aviation", label: "Aviation & Defense Systems", pattern: "(aircraft|aviation|defense|propulsion|avionics|flight)" },
  ],
  Biotechnology: [
    { id: "ai_bio", label: "Computational Bio & Drug Discovery", pattern: "(drug|molecule|protein|genomic|ai|computational|therapeutics)" },
    { id: "lab", label: "Lab Automation & Diagnostics", pattern: "(lab|diagnostic|assay|sequencing|clinical|biotech|instrument)" },
    { id: "synbio", label: "Synthetic Bio & Materials", pattern: "(synthetic|fermentation|microbe|cell|bio-based|agriculture)" },
  ],
  Healthcare: [
    { id: "clinical", label: "Clinical & Provider Software", pattern: "(ehr|clinic|hospital|doctor|patient|telehealth|billing|hipaa)" },
    { id: "medtech", label: "MedTech, Devices & Diagnostics", pattern: "(device|diagnostic|imaging|sensor|wearable|surgical|fda)" },
    { id: "wellness", label: "Mental Health & Consumer Wellness", pattern: "(mental|therapy|fitness|nutrition|sleep|wellness)" },
  ],
  "E-Commerce": [
    { id: "enablers", label: "Commerce SaaS & Tooling", pattern: "(shopify|checkout|conversion|analytics|inventory|fulfillment|storefront)" },
    { id: "dtc", label: "DTC Brands & Marketplaces", pattern: "(brand|marketplace|shop|apparel|beauty|home|subscription)" },
  ],
};

export interface ExplorerCategoryStat {
  category: string;
  count: number;
  isB2bCore: boolean;
}

export interface ExplorerSummary {
  totalMatches: number;
  totalCatalog: number;
  categories: ExplorerCategoryStat[];
  sources: {
    producthunt: number;
    wellfound: number;
    playStore: number;
    appStore: number;
    facebookAds: number;
  };
  liveVerifiedCount: number;
  queryTimeMs: number;
}

export interface ExplorerCompany {
  id: number;
  name: string;
  description: string | null;
  location: string | null;
  url: string;
  category: string;
  rank: number | null;
  sources: string[];
  cachedPing?: PingResult | null;
}

export interface ExplorerSubClusterStat {
  id: string;
  label: string;
  count: number;
}

export interface ExplorerCompaniesResponse {
  companies: ExplorerCompany[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  subClusters: ExplorerSubClusterStat[];
  queryTimeMs: number;
}

export interface PingResult {
  companyId: number;
  url: string;
  isLive: boolean;
  statusCode: number | null;
  statusLabel: "Live" | "Redirected" | "Blocked / Auth" | "Offline";
  finalUrl: string | null;
  pageTitle: string | null;
  latencyMs: number;
  checkedAt: string;
  cached: boolean;
}

// In-memory 30-min cache for URL liveness checks (zero write permission needed on DB)
const pingCache = new Map<number, { result: PingResult; expiresAt: number }>();

function buildWhereClause(params: {
  q?: string;
  category?: string;
  subCategory?: string;
  source?: string;
  b2bOnly?: boolean;
  liveOnly?: boolean;
}) {
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (params.q && params.q.trim()) {
    values.push(`%${params.q.trim()}%`);
    const idx = values.length;
    conditions.push(
      `(coalesce(name, '') || ' ' || coalesce(description, '') || ' ' || coalesce(url, '')) ILIKE $${idx}`
    );
  }

  if (params.b2bOnly && (!params.category || params.category === "all")) {
    values.push([...B2B_CORE_CATEGORIES]);
    conditions.push(`category::text = ANY($${values.length}::text[])`);
  }

  if (params.category && params.category !== "all") {
    if (params.category === "Uncategorized") {
      conditions.push(`category IS NULL`);
    } else {
      values.push(params.category);
      conditions.push(`category::text = $${values.length}`);
    }
  }

  if (params.category && params.subCategory && params.subCategory !== "all") {
    const defs = CATEGORY_SUBCLUSTERS[params.category] || [];
    const match = defs.find((d) => d.id === params.subCategory);
    if (match) {
      values.push(match.pattern);
      conditions.push(
        `(coalesce(name, '') || ' ' || coalesce(description, '')) ~* $${values.length}`
      );
    }
  }

  if (params.source && params.source !== "all") {
    if (params.source === "producthunt") conditions.push(`producthunt_id IS NOT NULL`);
    else if (params.source === "wellfound") conditions.push(`wellfound_id IS NOT NULL`);
    else if (params.source === "facebook_ads") conditions.push(`facebook_ads_id IS NOT NULL`);
    else if (params.source === "app_store") conditions.push(`app_store_id IS NOT NULL`);
    else if (params.source === "play_store") conditions.push(`play_store_id IS NOT NULL`);
  }

  if (params.liveOnly) {
    conditions.push(
      `EXISTS (SELECT 1 FROM public.company_ping_cache p WHERE p.company_id = public.company_master.id AND p.is_live = true)`
    );
  }

  return {
    whereSql: conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "",
    values,
  };
}

export async function getExplorerSummary(params: {
  q?: string;
  b2bOnly?: boolean;
  source?: string;
  liveOnly?: boolean;
}): Promise<ExplorerSummary> {
  const pool = getPgPool();
  if (!pool) {
    throw new Error("DATABASE_URL is not configured for company explorer.");
  }

  const t0 = Date.now();
  const { whereSql, values } = buildWhereClause({
    q: params.q,
    b2bOnly: params.b2bOnly,
    source: params.source,
    liveOnly: params.liveOnly,
  });

  const [catRes, srcRes, totalRes, liveRes] = await Promise.all([
    pool.query(
      `SELECT coalesce(category::text, 'Uncategorized') AS category, count(*)::int AS count
       FROM public.company_master
       ${whereSql}
       GROUP BY 1
       ORDER BY count DESC`,
      values
    ),
    pool.query(
      `SELECT
         count(*)::int AS total,
         count(producthunt_id)::int AS producthunt,
         count(wellfound_id)::int AS wellfound,
         count(play_store_id)::int AS play_store,
         count(app_store_id)::int AS app_store,
         count(facebook_ads_id)::int AS facebook_ads
       FROM public.company_master
       ${whereSql}`,
      values
    ),
    pool.query(`SELECT count(*)::int AS n FROM public.company_master`),
    pool
      .query(`SELECT count(*)::int AS n FROM public.company_ping_cache WHERE is_live = true`)
      .catch(() => ({ rows: [{ n: 0 }] })),
  ]);

  const b2bSet = new Set<string>(B2B_CORE_CATEGORIES);
  const categories: ExplorerCategoryStat[] = catRes.rows.map((r) => ({
    category: r.category,
    count: r.count,
    isB2bCore: b2bSet.has(r.category),
  }));

  const s = srcRes.rows[0] || {};
  return {
    totalMatches: Number(s.total || 0),
    totalCatalog: Number(totalRes.rows[0]?.n || 0),
    categories,
    sources: {
      producthunt: Number(s.producthunt || 0),
      wellfound: Number(s.wellfound || 0),
      playStore: Number(s.play_store || 0),
      appStore: Number(s.app_store || 0),
      facebookAds: Number(s.facebook_ads || 0),
    },
    liveVerifiedCount: Number(liveRes.rows[0]?.n || 0),
    queryTimeMs: Date.now() - t0,
  };
}

export async function searchExplorerCompanies(params: {
  q?: string;
  category?: string;
  subCategory?: string;
  source?: string;
  b2bOnly?: boolean;
  liveOnly?: boolean;
  page?: number;
  limit?: number;
}): Promise<ExplorerCompaniesResponse> {
  const pool = getPgPool();
  if (!pool) {
    throw new Error("DATABASE_URL is not configured for company explorer.");
  }

  const t0 = Date.now();
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(48, Math.max(1, params.limit || 24));
  const offset = (page - 1) * limit;

  const { whereSql, values } = buildWhereClause({
    q: params.q,
    category: params.category,
    subCategory: params.subCategory,
    source: params.source,
    b2bOnly: params.b2bOnly,
    liveOnly: params.liveOnly,
  });

  const listValues = [...values, limit, offset];
  const limitIdx = values.length + 1;
  const offsetIdx = values.length + 2;

  const [rowsRes, countRes] = await Promise.all([
    pool.query(
      `SELECT
         id,
         name,
         left(description, 320) AS description,
         location,
         url,
         coalesce(category::text, 'Uncategorized') AS category,
         rank,
         (producthunt_id IS NOT NULL) AS from_ph,
         (wellfound_id IS NOT NULL) AS from_wf,
         (facebook_ads_id IS NOT NULL) AS from_fb,
         (app_store_id IS NOT NULL) AS from_ios,
         (play_store_id IS NOT NULL) AS from_android
       FROM public.company_master
       ${whereSql}
       ORDER BY (facebook_ads_id IS NOT NULL) DESC, (wellfound_id IS NOT NULL) DESC, rank DESC NULLS LAST, id DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      listValues
    ),
    pool.query(
      `SELECT count(*)::int AS total FROM public.company_master ${whereSql}`,
      values
    ),
  ]);

  // Compute sub-cluster counts when a specific category is selected
  let subClusters: ExplorerSubClusterStat[] = [];
  if (params.category && CATEGORY_SUBCLUSTERS[params.category]) {
    const defs = CATEGORY_SUBCLUSTERS[params.category];
    const baseWhere = buildWhereClause({
      q: params.q,
      category: params.category,
      source: params.source,
      b2bOnly: params.b2bOnly,
      liveOnly: params.liveOnly,
    });

    const filterSelects = defs.map((def, i) => {
      baseWhere.values.push(def.pattern);
      const pIdx = baseWhere.values.length;
      return `count(*) FILTER (WHERE (coalesce(name, '') || ' ' || coalesce(description, '')) ~* $${pIdx})::int AS c_${i}`;
    });

    const subRes = await pool.query(
      `SELECT ${filterSelects.join(", ")} FROM public.company_master ${baseWhere.whereSql}`,
      baseWhere.values
    );
    const row = subRes.rows[0] || {};
    subClusters = defs
      .map((def, i) => ({
        id: def.id,
        label: def.label,
        count: Number(row[`c_${i}`] || 0),
      }))
      .filter((s) => s.count > 0)
      .sort((a, b) => b.count - a.count);
  }

  const total = Number(countRes.rows[0]?.total || 0);
  const ids = rowsRes.rows.map((r) => Number(r.id)).filter((id) => !Number.isNaN(id));
  const dbPingMap = new Map<number, PingResult>();
  const db = getDb();
  if (db && ids.length > 0) {
    try {
      const cachedRows = await db
        .select()
        .from(companyPingCache)
        .where(inArray(companyPingCache.companyId, ids));
      for (const cr of cachedRows) {
        dbPingMap.set(cr.companyId, {
          companyId: cr.companyId,
          url: cr.url,
          isLive: cr.isLive,
          statusCode: cr.statusCode,
          statusLabel: cr.statusLabel as PingResult["statusLabel"],
          finalUrl: cr.finalUrl,
          pageTitle: cr.pageTitle,
          latencyMs: cr.latencyMs,
          checkedAt: cr.checkedAt.toISOString(),
          cached: true,
        });
      }
    } catch {
      // company_ping_cache not created yet — safe fallback
    }
  }

  const companies: ExplorerCompany[] = rowsRes.rows.map((r) => {
    const id = Number(r.id);
    const sources: string[] = [];
    if (r.from_wf) sources.push("Wellfound");
    if (r.from_ph) sources.push("Product Hunt");
    if (r.from_fb) sources.push("Active Ads");
    if (r.from_ios) sources.push("App Store");
    if (r.from_android) sources.push("Play Store");
    return {
      id,
      name: r.name || "Untitled Company",
      description: r.description || null,
      location: r.location || null,
      url: r.url || "",
      category: r.category,
      rank: r.rank !== null && r.rank !== undefined ? Number(r.rank) : null,
      sources,
      cachedPing: dbPingMap.get(id) ?? pingCache.get(id)?.result ?? null,
    };
  });

  return {
    companies,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    subClusters,
    queryTimeMs: Date.now() - t0,
  };
}

function isSafePublicUrl(rawUrl: string): string | null {
  try {
    const normalized = /^https?:\/\//i.test(rawUrl.trim())
      ? rawUrl.trim()
      : `https://${rawUrl.trim()}`;
    const u = new URL(normalized);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    const host = u.hostname.toLowerCase();
    // Basic SSRF protection: block localhost, internal/private IP ranges
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host === "::1"
    ) {
      return null;
    }
    return u.toString();
  } catch {
    return null;
  }
}

export async function pingCompanyWebsite(
  companyId: number,
  forceRefresh = false
): Promise<PingResult> {
  if (!forceRefresh) {
    const memCached = pingCache.get(companyId);
    if (memCached && memCached.expiresAt > Date.now()) {
      return { ...memCached.result, cached: true };
    }

    const db = getDb();
    if (db) {
      try {
        const rows = await db
          .select()
          .from(companyPingCache)
          .where(eq(companyPingCache.companyId, companyId))
          .limit(1);
        const row = rows[0];
        // Reuse DB ping cache for 7 days unless forced
        if (row && Date.now() - row.checkedAt.getTime() < 7 * 86_400_000) {
          const result: PingResult = {
            companyId: row.companyId,
            url: row.url,
            isLive: row.isLive,
            statusCode: row.statusCode,
            statusLabel: row.statusLabel as PingResult["statusLabel"],
            finalUrl: row.finalUrl,
            pageTitle: row.pageTitle,
            latencyMs: row.latencyMs,
            checkedAt: row.checkedAt.toISOString(),
            cached: true,
          };
          pingCache.set(companyId, { result, expiresAt: Date.now() + 30 * 60_000 });
          return result;
        }
      } catch {
        // table not created yet — continue live ping
      }
    }
  }

  const pool = getPgPool();
  if (!pool) {
    throw new Error("DATABASE_URL is not configured.");
  }

  const res = await pool.query(
    `SELECT id, url FROM public.company_master WHERE id = $1 LIMIT 1`,
    [companyId]
  );
  const row = res.rows[0];
  if (!row || !row.url) {
    throw new Error("Company not found");
  }

  const safeUrl = isSafePublicUrl(row.url);
  if (!safeUrl) {
    return {
      companyId,
      url: row.url,
      isLive: false,
      statusCode: null,
      statusLabel: "Offline",
      finalUrl: null,
      pageTitle: null,
      latencyMs: 0,
      checkedAt: new Date().toISOString(),
      cached: false,
    };
  }

  const t0 = Date.now();
  let statusCode: number | null = null;
  let finalUrl: string | null = null;
  let pageTitle: string | null = null;
  let isLive = false;
  let statusLabel: PingResult["statusLabel"] = "Offline";

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3800);
    const resp = await fetch(safeUrl, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; KollaborateExplorer/2.0)",
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
      },
    });
    clearTimeout(timer);

    statusCode = resp.status;
    finalUrl = resp.url || safeUrl;

    if (resp.status >= 200 && resp.status < 400) {
      isLive = true;
      const origHost = new URL(safeUrl).hostname.replace(/^www\./, "");
      const finalHost = new URL(finalUrl).hostname.replace(/^www\./, "");
      statusLabel = origHost !== finalHost ? "Redirected" : "Live";

      const ct = resp.headers.get("content-type") || "";
      if (ct.includes("text/html")) {
        const html = (await resp.text()).slice(0, 12000);
        const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        if (match) {
          pageTitle = match[1].replace(/\s+/g, " ").trim().slice(0, 110);
        }
      }
    } else if (resp.status === 401 || resp.status === 403 || resp.status === 429) {
      // Site is up and actively protected by Cloudflare/WAF
      isLive = true;
      statusLabel = "Blocked / Auth";
    } else {
      isLive = false;
      statusLabel = "Offline";
    }
  } catch {
    isLive = false;
    statusLabel = "Offline";
  }

  const result: PingResult = {
    companyId,
    url: safeUrl,
    isLive,
    statusCode,
    statusLabel,
    finalUrl,
    pageTitle,
    latencyMs: Date.now() - t0,
    checkedAt: new Date().toISOString(),
    cached: false,
  };

  pingCache.set(companyId, { result, expiresAt: Date.now() + 30 * 60_000 });

  const db = getDb();
  if (db) {
    try {
      await db
        .insert(companyPingCache)
        .values({
          companyId: result.companyId,
          url: result.url,
          isLive: result.isLive,
          statusCode: result.statusCode,
          statusLabel: result.statusLabel,
          finalUrl: result.finalUrl,
          pageTitle: result.pageTitle,
          latencyMs: result.latencyMs,
          checkedAt: new Date(result.checkedAt),
        })
        .onConflictDoUpdate({
          target: companyPingCache.companyId,
          set: {
            url: result.url,
            isLive: result.isLive,
            statusCode: result.statusCode,
            statusLabel: result.statusLabel,
            finalUrl: result.finalUrl,
            pageTitle: result.pageTitle,
            latencyMs: result.latencyMs,
            checkedAt: new Date(result.checkedAt),
          },
        });
    } catch {
      // company_ping_cache not yet created — memory cache still holds it
    }
  }

  return result;
}
