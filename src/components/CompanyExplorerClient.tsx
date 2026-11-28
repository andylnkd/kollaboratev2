"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Database,
  ExternalLink,
  Globe,
  Layers,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import type {
  ExplorerCompaniesResponse,
  ExplorerCompany,
  ExplorerSummary,
  PingResult,
} from "@/services/explorer";
import type { BrandAnalysisResult } from "@/services/analyzer";

interface Props {
  initialSummary: ExplorerSummary;
  initialData: ExplorerCompaniesResponse;
}

const QUICK_SEARCHES = [
  "automation",
  "robotics",
  "chemical",
  "drone",
  "construction",
  "scada",
  "fleet",
  "workflow",
];

const SOURCE_OPTIONS = [
  { key: "all", label: "All Sources" },
  { key: "producthunt", label: "Product Hunt" },
  { key: "wellfound", label: "Wellfound" },
  { key: "facebook_ads", label: "Active Ads" },
  { key: "app_store", label: "App Store" },
  { key: "play_store", label: "Play Store" },
] as const;

function displayDomain(rawUrl: string): string {
  try {
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    return new URL(normalized).hostname.replace(/^www\./, "");
  } catch {
    return rawUrl.slice(0, 32);
  }
}

function safeHref(rawUrl: string): string {
  if (!rawUrl) return "#";
  return /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
}

export default function CompanyExplorerClient({ initialSummary, initialData }: Props) {
  const router = useRouter();
  const [summary, setSummary] = useState<ExplorerSummary>(initialSummary);
  const [data, setData] = useState<ExplorerCompaniesResponse>(initialData);

  const [queryInput, setQueryInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [b2bOnly, setB2bOnly] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedSub, setSelectedSub] = useState<string>("all");
  const [selectedSource, setSelectedSource] = useState<string>("all");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [pings, setPings] = useState<Record<number, PingResult>>({});
  const [pingingIds, setPingingIds] = useState<Record<number, boolean>>({});
  const [batchPinging, setBatchPinging] = useState(false);

  // Quick B2B Strategy Preview Drawer
  const [previewCompany, setPreviewCompany] = useState<ExplorerCompany | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewAnalysis, setPreviewAnalysis] = useState<BrandAnalysisResult | null>(null);
  const [creatingCampaign, setCreatingCampaign] = useState(false);

  const firstLoadRef = useRef(true);

  // Debounce free-text search
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(queryInput.trim());
      setPage(1);
    }, 240);
    return () => clearTimeout(t);
  }, [queryInput]);

  // Fetch summary whenever query / b2bOnly / source changes
  useEffect(() => {
    if (firstLoadRef.current) return;
    let active = true;
    const sp = new URLSearchParams();
    if (debouncedQuery) sp.set("q", debouncedQuery);
    if (b2bOnly) sp.set("b2bOnly", "true");
    if (selectedSource !== "all") sp.set("source", selectedSource);

    fetch(`/api/explore/summary?${sp.toString()}`)
      .then((r) => r.json())
      .then((res) => {
        if (active && res && Array.isArray(res.categories)) {
          setSummary(res);
          setFetchError(null);
        }
      })
      .catch(() => {
        if (active) setFetchError("Could not reach the explorer API — please refresh.");
      });

    return () => {
      active = false;
    };
  }, [debouncedQuery, b2bOnly, selectedSource]);

  // Fetch paginated companies + sub-category counts
  useEffect(() => {
    if (firstLoadRef.current) {
      firstLoadRef.current = false;
      return;
    }
    let active = true;
    setLoading(true);
    setFetchError(null);
    const sp = new URLSearchParams();
    if (debouncedQuery) sp.set("q", debouncedQuery);
    if (selectedCategory !== "all") sp.set("category", selectedCategory);
    if (selectedSub !== "all") sp.set("sub", selectedSub);
    if (selectedSource !== "all") sp.set("source", selectedSource);
    if (b2bOnly) sp.set("b2bOnly", "true");
    sp.set("page", String(page));
    sp.set("limit", "24");

    fetch(`/api/explore/companies?${sp.toString()}`)
      .then((r) => {
        if (!r.ok) throw new Error("API error");
        return r.json();
      })
      .then((res) => {
        if (active && res && Array.isArray(res.companies)) {
          setData(res);
        }
      })
      .catch(() => {
        if (active) setFetchError("Could not load matching companies — check server connection.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [debouncedQuery, selectedCategory, selectedSub, selectedSource, b2bOnly, page]);

  async function pingOne(companyId: number, force = false) {
    setPingingIds((prev) => ({ ...prev, [companyId]: true }));
    try {
      const res = await fetch(`/api/explore/ping?id=${companyId}${force ? "&force=true" : ""}`);
      const json = await res.json();
      if (res.ok && json.companyId) {
        setPings((prev) => ({ ...prev, [companyId]: json }));
      }
    } finally {
      setPingingIds((prev) => ({ ...prev, [companyId]: false }));
    }
  }

  async function pingVisibleBatch() {
    const targets = data.companies
      .slice(0, 8)
      .filter((c) => !pings[c.id] && !c.cachedPing)
      .map((c) => c.id);
    if (targets.length === 0) return;
    setBatchPinging(true);
    await Promise.allSettled(targets.map((id) => pingOne(id)));
    setBatchPinging(false);
  }

  async function openPitchPreview(company: ExplorerCompany) {
    setPreviewCompany(company);
    setPreviewAnalysis(null);
    setPreviewLoading(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: safeHref(company.url),
          goal: `${company.name} (${company.category}) — ${company.description || ""}`.slice(0, 260),
        }),
      });
      const json = await res.json();
      if (res.ok) setPreviewAnalysis(json);
    } finally {
      setPreviewLoading(false);
    }
  }

  async function launchCampaignFromPreview() {
    if (!previewAnalysis) return;
    setCreatingCampaign(true);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: previewCompany?.id ?? null,
          brandName: previewCompany?.name || previewAnalysis.brandName,
          brandUrl: previewAnalysis.brandUrl,
          industry: previewCompany?.category || previewAnalysis.industry,
          productSummary: previewCompany?.description || previewAnalysis.productSummary,
          targetBuyer: previewAnalysis.targetBuyer,
          pitchStyle: previewAnalysis.recommendedPitchStyle,
          ctaGoal: "Book 15-minute technical demo or download ROI sheet",
          doSay: previewAnalysis.doSay,
          neverSay: previewAnalysis.neverSay,
          budgetCents: 500000,
        }),
      });
      const json = await res.json();
      if (res.ok && json.campaign?.id) {
        router.push(`/ops/campaigns/${json.campaign.id}`);
      }
    } finally {
      setCreatingCampaign(false);
    }
  }

  function handleCategoryClick(category: string) {
    if (selectedCategory === category) {
      setSelectedCategory("all");
      setSelectedSub("all");
    } else {
      setSelectedCategory(category);
      setSelectedSub("all");
    }
    setPage(1);
  }

  function resetAll() {
    setQueryInput("");
    setDebouncedQuery("");
    setSelectedCategory("all");
    setSelectedSub("all");
    setSelectedSource("all");
    setPage(1);
  }

  const maxCatCount = Math.max(1, ...summary.categories.map((c) => c.count));

  return (
    <div style={{ display: "grid", gap: "24px" }}>
      {/* Editorial Header + Live DB Stats */}
      <section
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: "16px",
        }}
      >
        <div>
          <span className="kicker">Live Hetzner PostgreSQL 16 · Company Atlas</span>
          <h1 style={{ fontSize: "38px", marginTop: "6px", lineHeight: 1.1 }}>
            Explore {summary.totalCatalog.toLocaleString()} indexed companies
          </h1>
          <p style={{ margin: "8px 0 0", color: "var(--ink-secondary)", maxWidth: "680px" }}>
            Click any sector to expand sub-categories, search across names and descriptions in real
            time, verify whether sites are still active, and jump straight into a B2B pitch brief.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <span className="badge badge-verified">
            <Database size={12} /> Live `company_master` ({data.queryTimeMs}ms)
          </span>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "13px",
              padding: "6px 12px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-strong)",
              background: b2bOnly ? "var(--bg-tint)" : "var(--bg-surface)",
              cursor: "pointer",
              fontWeight: 500,
            }}
          >
            <input
              type="checkbox"
              checked={b2bOnly}
              onChange={(e) => {
                setB2bOnly(e.target.checked);
                setSelectedCategory("all");
                setSelectedSub("all");
                setPage(1);
              }}
            />
            B2B &amp; Industrial Focus
          </label>
        </div>
      </section>

      {/* Search Bar & Source Filters */}
      <section className="sheet" style={{ padding: "20px 22px", display: "grid", gap: "14px" }}>
        <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ position: "relative", flex: "1 1 320px" }}>
            <Search
              size={16}
              color="#76736B"
              style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }}
            />
            <input
              id="explore-search-input"
              className="input"
              style={{ paddingLeft: "36px", paddingRight: "34px", height: "42px" }}
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Free-text search across 48,763 names, descriptions & URLs (e.g. robotics, chemical, drone, erp)..."
            />
            {queryInput && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQueryInput("")}
                style={{
                  position: "absolute",
                  right: "8px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "transparent",
                  border: 0,
                  cursor: "pointer",
                  color: "var(--ink-muted)",
                  padding: "4px",
                }}
              >
                <X size={15} />
              </button>
            )}
          </div>

          {(debouncedQuery || selectedCategory !== "all" || selectedSource !== "all") && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={resetAll}>
              Reset Filters
            </button>
          )}
        </div>

        {/* Quick Search Chips + Source Filter Row */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px" }}>
            <span style={{ fontSize: "12px", color: "var(--ink-muted)" }}>Try:</span>
            {QUICK_SEARCHES.map((term) => (
              <button
                key={term}
                type="button"
                className="btn btn-ghost btn-sm"
                style={{
                  height: "26px",
                  padding: "0 9px",
                  fontSize: "12px",
                  border: "1px solid var(--border-hairline)",
                  background: debouncedQuery === term ? "var(--bg-tint)" : "transparent",
                  color: debouncedQuery === term ? "var(--accent-forest)" : "var(--ink-secondary)",
                }}
                onClick={() => setQueryInput(term)}
              >
                {term}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            {SOURCE_OPTIONS.map((src) => {
              const active = selectedSource === src.key;
              const countMap: Record<string, number> = {
                all: summary.totalMatches,
                producthunt: summary.sources.producthunt,
                wellfound: summary.sources.wellfound,
                facebook_ads: summary.sources.facebookAds,
                app_store: summary.sources.appStore,
                play_store: summary.sources.playStore,
              };
              return (
                <button
                  key={src.key}
                  type="button"
                  onClick={() => {
                    setSelectedSource(src.key);
                    setPage(1);
                  }}
                  style={{
                    padding: "4px 10px",
                    borderRadius: "999px",
                    fontSize: "11.5px",
                    fontFamily: "var(--font-mono)",
                    cursor: "pointer",
                    border: active
                      ? "1px solid var(--accent-forest)"
                      : "1px solid var(--border-hairline)",
                    background: active ? "var(--accent-forest)" : "var(--bg-subtle)",
                    color: active ? "#ffffff" : "var(--ink-secondary)",
                  }}
                >
                  {src.label} ({(countMap[src.key] || 0).toLocaleString()})
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* VISUAL CATEGORY ATLAS (Proportional Interactive Tiles + Expandable Sub-Categories) */}
      <section className="sheet" style={{ padding: "22px 24px", display: "grid", gap: "16px" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Layers size={16} color="#14532D" />
            <span className="kicker">Visual Category Atlas — Click Any Sector to Expand Sub-Categories</span>
          </div>
          <span className="font-mono" style={{ fontSize: "12px", color: "var(--ink-muted)" }}>
            {summary.totalMatches.toLocaleString()} matching companies across{" "}
            {summary.categories.length} sectors
          </span>
        </div>

        {/* Proportional Sector Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(185px, 1fr))",
            gap: "10px",
          }}
        >
          {summary.categories.map((cat) => {
            const isSelected = selectedCategory === cat.category;
            // Log-scaled visual width so niche industrial sectors (250–700) stay clearly legible next to Software (17k)
            const relPct = Math.max(
              10,
              Math.round((Math.log10(cat.count + 1) / Math.log10(maxCatCount + 1)) * 100)
            );
            return (
              <button
                key={cat.category}
                type="button"
                onClick={() => handleCategoryClick(cat.category)}
                style={{
                  textAlign: "left",
                  padding: "12px 14px",
                  borderRadius: "var(--radius-md)",
                  cursor: "pointer",
                  border: isSelected
                    ? "1.5px solid var(--accent-forest)"
                    : "1px solid var(--border-hairline)",
                  background: isSelected ? "var(--bg-tint)" : "var(--bg-surface)",
                  transition: "all 0.14s ease",
                  display: "grid",
                  gap: "8px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "8px" }}>
                  <span
                    style={{
                      fontSize: "13px",
                      fontWeight: 600,
                      color: isSelected ? "var(--accent-forest)" : "var(--ink-primary)",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {cat.category}
                  </span>
                  <span
                    className="font-mono"
                    style={{
                      fontSize: "11.5px",
                      color: isSelected ? "var(--accent-forest)" : "var(--ink-muted)",
                      flexShrink: 0,
                    }}
                  >
                    {cat.count.toLocaleString()}
                  </span>
                </div>

                {/* Proportional Visual Density Bar */}
                <div
                  style={{
                    height: "5px",
                    width: "100%",
                    borderRadius: "999px",
                    background: "var(--bg-subtle)",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      height: "100%",
                      width: `${relPct}%`,
                      borderRadius: "999px",
                      background: cat.isB2bCore ? "var(--accent-forest)" : "var(--ink-muted)",
                      opacity: isSelected ? 1 : 0.72,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Expanded Sub-Categories Drawer */}
        {selectedCategory !== "all" && (
          <div
            className="sheet-subtle"
            style={{
              padding: "16px 18px",
              display: "grid",
              gap: "10px",
              borderLeft: "3px solid var(--accent-forest)",
            }}
          >
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <div>
                <span className="kicker">Expanded Sector · {selectedCategory}</span>
                <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--ink-secondary)" }}>
                  {data.subClusters.length > 0
                    ? "Drill into a live sub-category cluster below, or browse all companies in this sector:"
                    : "Showing all companies in this sector:"}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setSelectedCategory("all");
                  setSelectedSub("all");
                  setPage(1);
                }}
              >
                <X size={13} /> Collapse Sector
              </button>
            </div>

            {data.subClusters.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSub("all");
                    setPage(1);
                  }}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "var(--radius-sm)",
                    fontSize: "12.5px",
                    fontWeight: 500,
                    cursor: "pointer",
                    border:
                      selectedSub === "all"
                        ? "1px solid var(--accent-forest)"
                        : "1px solid var(--border-strong)",
                    background: selectedSub === "all" ? "var(--accent-forest)" : "var(--bg-surface)",
                    color: selectedSub === "all" ? "#ffffff" : "var(--ink-primary)",
                  }}
                >
                  All {selectedCategory}
                </button>
                {data.subClusters.map((sub) => {
                  const active = selectedSub === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => {
                        setSelectedSub(active ? "all" : sub.id);
                        setPage(1);
                      }}
                      style={{
                        padding: "6px 12px",
                        borderRadius: "var(--radius-sm)",
                        fontSize: "12.5px",
                        fontWeight: 500,
                        cursor: "pointer",
                        border: active
                          ? "1px solid var(--accent-forest)"
                          : "1px solid var(--border-strong)",
                        background: active ? "var(--accent-forest)" : "var(--bg-surface)",
                        color: active ? "#ffffff" : "var(--ink-primary)",
                      }}
                    >
                      {sub.label}{" "}
                      <span
                        className="font-mono"
                        style={{ opacity: 0.78, fontSize: "11.5px", marginLeft: "4px" }}
                      >
                        ({sub.count.toLocaleString()})
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Inline Strategy Preview Modal/Card if a company was clicked */}
      {previewCompany && (
        <section
          className="sheet"
          style={{
            padding: "24px",
            borderColor: "var(--accent-forest)",
            display: "grid",
            gap: "14px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px" }}>
            <div>
              <span className="kicker">Instant B2B Pitch Strategy · {previewCompany.category}</span>
              <h2 style={{ fontSize: "24px", marginTop: "4px" }}>{previewCompany.name}</h2>
              <a
                href={safeHref(previewCompany.url)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono"
                style={{ fontSize: "12px", color: "var(--accent-forest)", display: "inline-flex", alignItems: "center", gap: "4px" }}
              >
                {previewCompany.url} <ExternalLink size={12} />
              </a>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setPreviewCompany(null);
                setPreviewAnalysis(null);
              }}
            >
              <X size={15} /> Close
            </button>
          </div>

          {previewLoading ? (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13.5px", color: "var(--ink-secondary)" }}>
              <Loader2 size={16} /> Analyzing {displayDomain(previewCompany.url)} for B2B pitch angles...
            </div>
          ) : previewAnalysis ? (
            <div style={{ display: "grid", gap: "14px" }}>
              <div className="grid-2" style={{ gap: "14px" }}>
                <div className="sheet-subtle" style={{ padding: "14px", fontSize: "13px" }}>
                  <span className="kicker-muted">Target Buyer</span>
                  <p style={{ margin: "6px 0 0", fontWeight: 500 }}>{previewAnalysis.targetBuyer}</p>
                </div>
                <div className="sheet-subtle" style={{ padding: "14px", fontSize: "13px" }}>
                  <span className="kicker-muted">Recommended Pitch Style</span>
                  <p style={{ margin: "6px 0 0" }}>{previewAnalysis.recommendedPitchStyle}</p>
                </div>
              </div>
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={creatingCampaign}
                  onClick={launchCampaignFromPreview}
                >
                  {creatingCampaign ? "Creating Campaign..." : "Turn Into Live Campaign in Ops Desk"}
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          ) : null}
        </section>
      )}

      {/* Results Header + Batch Liveness Check */}
      <section style={{ display: "grid", gap: "16px" }}>
        {fetchError && <div className="callout callout-error">{fetchError}</div>}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
          }}
        >
          <div>
            <h2 style={{ fontSize: "24px" }}>
              {selectedCategory === "all" ? "Companies" : selectedCategory}
              {debouncedQuery ? ` matching “${debouncedQuery}”` : ""}
            </h2>
            <p className="font-mono" style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--ink-muted)" }}>
              Showing {data.companies.length} of {data.total.toLocaleString()} results · Page{" "}
              {data.page} of {data.totalPages.toLocaleString()}
            </p>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={batchPinging || data.companies.length === 0}
            onClick={pingVisibleBatch}
          >
            {batchPinging ? (
              <>
                <Loader2 size={13} /> Pinging Top 8 Sites...
              </>
            ) : (
              <>
                <Activity size={13} /> Check Top 8 Still Active
              </>
            )}
          </button>
        </div>

        {/* Company Cards Grid */}
        {loading ? (
          <div className="sheet" style={{ padding: "40px", textAlign: "center", color: "var(--ink-muted)" }}>
            <Loader2 size={20} /> Querying Hetzner PostgreSQL...
          </div>
        ) : data.companies.length === 0 ? (
          <div className="sheet" style={{ padding: "36px", textAlign: "center" }}>
            <h3 style={{ fontSize: "20px" }}>No matching companies</h3>
            <p style={{ color: "var(--ink-secondary)", fontSize: "14px" }}>
              Try a broader keyword or clear the active category/source filter.
            </p>
          </div>
        ) : (
          <div className="grid-2" style={{ gap: "16px" }}>
            {data.companies.map((company) => {
              const ping = pings[company.id] ?? company.cachedPing ?? null;
              const isPinging = pingingIds[company.id];
              const href = safeHref(company.url);

              return (
                <article
                  key={company.id}
                  className="sheet"
                  style={{
                    padding: "20px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    gap: "12px",
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        gap: "10px",
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            fontSize: "19px",
                            fontFamily: "var(--font-serif)",
                            fontWeight: 500,
                            color: "var(--ink-primary)",
                          }}
                        >
                          <span>{company.name}</span>
                          <ExternalLink size={14} color="#14532D" style={{ flexShrink: 0 }} />
                        </a>
                        <div
                          className="font-mono"
                          style={{
                            fontSize: "11.5px",
                            color: "var(--ink-muted)",
                            marginTop: "2px",
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            flexWrap: "wrap",
                          }}
                        >
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: "var(--accent-forest)" }}
                          >
                            {displayDomain(company.url)}
                          </a>
                          {company.location && (
                            <span style={{ display: "inline-flex", alignItems: "center", gap: "3px" }}>
                              <MapPin size={11} /> {company.location}
                            </span>
                          )}
                        </div>
                      </div>

                      <span className="badge">{company.category}</span>
                    </div>

                    <p
                      style={{
                        margin: "10px 0 0",
                        fontSize: "13.5px",
                        color: "var(--ink-secondary)",
                        lineHeight: 1.55,
                        display: "-webkit-box",
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                      }}
                    >
                      {company.description || "No description recorded in database."}
                    </p>

                    {/* Live Site Ping Result Banner */}
                    {ping && (
                      <div
                        className="sheet-subtle"
                        style={{
                          marginTop: "10px",
                          padding: "8px 10px",
                          fontSize: "12px",
                          display: "flex",
                          flexWrap: "wrap",
                          justifyContent: "space-between",
                          gap: "6px",
                        }}
                      >
                        <span
                          className="font-mono"
                          style={{
                            fontWeight: 600,
                            color: ping.isLive ? "var(--accent-forest)" : "var(--accent-danger)",
                          }}
                        >
                          ● {ping.statusLabel}
                          {ping.statusCode ? ` (${ping.statusCode})` : ""} · {ping.latencyMs}ms
                        </span>
                        {ping.pageTitle && (
                          <span style={{ color: "var(--ink-secondary)", maxWidth: "100%" }}>
                            “{ping.pageTitle}”
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Footer: Sources + Actions */}
                  <div
                    style={{
                      paddingTop: "10px",
                      borderTop: "1px solid var(--border-hairline)",
                      display: "flex",
                      flexWrap: "wrap",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                      {company.sources.map((src) => (
                        <span
                          key={src}
                          className={`badge ${src === "Active Ads" || src === "Wellfound" ? "badge-verified" : ""}`}
                          style={{ fontSize: "10.5px", padding: "2px 7px" }}
                        >
                          {src}
                        </span>
                      ))}
                    </div>

                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ border: "1px solid var(--border-hairline)", height: "28px", fontSize: "12px" }}
                        disabled={isPinging}
                        onClick={() => pingOne(company.id, Boolean(ping))}
                      >
                        {isPinging ? (
                          <Loader2 size={12} />
                        ) : (
                          <>
                            <Globe size={12} /> {ping ? "Re-check" : "Check Live"}
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ height: "28px", fontSize: "12px" }}
                        onClick={() => openPitchPreview(company)}
                      >
                        <Sparkles size={12} /> Pitch Strategy
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            paddingTop: "8px",
          }}
        >
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft size={14} /> Previous
          </button>
          <span className="font-mono" style={{ fontSize: "12px", color: "var(--ink-muted)" }}>
            Page {data.page} / {data.totalPages.toLocaleString()}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={page >= data.totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
          >
            Next <ChevronRight size={14} />
          </button>
        </div>
      </section>
    </div>
  );
}
