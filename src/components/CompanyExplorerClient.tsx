"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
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
  Lock,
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
  isAuthenticated: boolean;
  isOperator: boolean;
  isPaid: boolean;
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

export default function CompanyExplorerClient({
  initialSummary,
  initialData,
  isAuthenticated,
  isOperator,
  isPaid,
}: Props) {
  const router = useRouter();
  const [summary, setSummary] = useState<ExplorerSummary>(initialSummary);
  const [data, setData] = useState<ExplorerCompaniesResponse>(initialData);

  const [queryInput, setQueryInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [b2bOnly, setB2bOnly] = useState(false);
  const [liveOnly, setLiveOnly] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedSub, setSelectedSub] = useState<string>("all");
  const [selectedSource, setSelectedSource] = useState<string>("all");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [authGateReason, setAuthGateReason] = useState<string | null>(null);
  const [paywallReason, setPaywallReason] = useState<string | null>(null);
  const [pings, setPings] = useState<Record<number, PingResult>>({});
  const [pingingIds, setPingingIds] = useState<Record<number, boolean>>({});
  const [batchPinging, setBatchPinging] = useState(false);

  // Quick B2B Strategy Preview Drawer
  const [previewCompany, setPreviewCompany] = useState<ExplorerCompany | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewAnalysis, setPreviewAnalysis] = useState<BrandAnalysisResult | null>(null);
  const [creatingCampaign, setCreatingCampaign] = useState(false);

  const firstLoadRef = useRef(true);

  function promptAuthGate(reason: string) {
    setAuthGateReason(reason);
  }

  // Debounce free-text search (signed-in only)
  useEffect(() => {
    if (!isAuthenticated) return;
    const t = setTimeout(() => {
      setDebouncedQuery(queryInput.trim());
      setPage(1);
    }, 240);
    return () => clearTimeout(t);
  }, [queryInput, isAuthenticated]);

  // Fetch summary whenever query / b2bOnly / source / liveOnly changes
  useEffect(() => {
    if (firstLoadRef.current) return;
    let active = true;
    const sp = new URLSearchParams();
    if (isAuthenticated && debouncedQuery) sp.set("q", debouncedQuery);
    if (b2bOnly) sp.set("b2bOnly", "true");
    if (isAuthenticated && liveOnly) sp.set("liveOnly", "true");
    if (isAuthenticated && selectedSource !== "all") sp.set("source", selectedSource);

    fetch(`/api/explore/summary?${sp.toString()}`)
      .then((r) => {
        if (r.status === 401) {
          if (active) {
            setAuthGateReason("Sign in free to search and filter across 48,763 companies.");
          }
          return null;
        }
        return r.json();
      })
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
  }, [debouncedQuery, b2bOnly, liveOnly, selectedSource, isAuthenticated]);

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
    if (isAuthenticated && debouncedQuery) sp.set("q", debouncedQuery);
    if (selectedCategory !== "all") sp.set("category", selectedCategory);
    if (isAuthenticated && selectedSub !== "all") sp.set("sub", selectedSub);
    if (isAuthenticated && selectedSource !== "all") sp.set("source", selectedSource);
    if (b2bOnly) sp.set("b2bOnly", "true");
    if (isAuthenticated && liveOnly) sp.set("liveOnly", "true");
    sp.set("page", String(isAuthenticated ? page : 1));
    sp.set("limit", String(isAuthenticated ? 24 : 4));

    fetch(`/api/explore/companies?${sp.toString()}`)
      .then((r) => {
        if (r.status === 401) {
          if (active) {
            setAuthGateReason(
              "Create a free Brand account to search, filter, and paginate all 48,763 companies."
            );
          }
          return null;
        }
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
  }, [debouncedQuery, selectedCategory, selectedSub, selectedSource, b2bOnly, liveOnly, page, isAuthenticated]);

  async function pingOne(companyId: number, force = false) {
    if (!isAuthenticated) {
      promptAuthGate("Sign in free to run live website availability checks.");
      return;
    }
    setPingingIds((prev) => ({ ...prev, [companyId]: true }));
    try {
      const res = await fetch(`/api/explore/ping?id=${companyId}${force ? "&force=true" : ""}`);
      if (res.status === 401) {
        promptAuthGate("Sign in free to run live website availability checks.");
        return;
      }
      const json = await res.json();
      if (res.ok && json.companyId) {
        setPings((prev) => ({ ...prev, [companyId]: json }));
      }
    } finally {
      setPingingIds((prev) => ({ ...prev, [companyId]: false }));
    }
  }

  async function pingVisibleBatch() {
    if (!isAuthenticated) {
      promptAuthGate("Sign in free to verify whether company websites are still active.");
      return;
    }
    if (!isPaid) {
      setPaywallReason(
        "Batch liveness checks (8 sites at once) are included in the Kollaborate Pilot & Pro plans. Free accounts can still check sites individually."
      );
      return;
    }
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
    if (!isAuthenticated) {
      promptAuthGate(
        `Sign in free to generate an instant B2B YouTube pitch strategy for ${company.name}.`
      );
      return;
    }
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
    if (!previewAnalysis || !isOperator) return;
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
    setLiveOnly(false);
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
          <span className="kicker">Live B2B &amp; Startup Directory · Company Atlas</span>
          <h1 style={{ fontSize: "clamp(28px, 4vw, 38px)", marginTop: "6px", lineHeight: 1.1 }}>
            Explore {summary.totalCatalog.toLocaleString()} indexed companies
          </h1>
          <p style={{ margin: "8px 0 0", color: "var(--ink-secondary)", maxWidth: "680px" }}>
            Browse all {summary.totalCatalog.toLocaleString()} companies by sector, filter to
            verified active sites, and generate instant B2B YouTube pitch angles.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <span className="badge badge-verified">
            <Database size={12} /> Live Atlas · {data.queryTimeMs}ms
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
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "13px",
              padding: "6px 12px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-strong)",
              background: liveOnly ? "var(--bg-tint)" : "var(--bg-surface)",
              cursor: "pointer",
              fontWeight: 500,
            }}
          >
            <input
              type="checkbox"
              checked={liveOnly}
              onChange={(e) => {
                if (!isAuthenticated) {
                  promptAuthGate("Sign in free to filter to verified live websites.");
                  return;
                }
                setLiveOnly(e.target.checked);
                setPage(1);
              }}
            />
            Live Only
            {summary.liveVerifiedCount > 0 && (
              <span className="font-mono" style={{ fontSize: "11.5px", color: "var(--ink-muted)" }}>
                ({summary.liveVerifiedCount.toLocaleString()})
              </span>
            )}
          </label>
        </div>
      </section>

      {/* Inline Freemium Auth Gate Banner */}
      {!isAuthenticated && authGateReason && (
        <section
          className="sheet"
          style={{
            padding: "18px 22px",
            borderColor: "var(--accent-forest)",
            background: "var(--bg-tint)",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "14px",
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", gap: "10px", maxWidth: "620px" }}>
            <Lock size={16} color="#14532D" style={{ marginTop: "3px", flexShrink: 0 }} />
            <div>
              <strong style={{ fontSize: "14px", color: "var(--ink-primary)" }}>
                {authGateReason}
              </strong>
              <p style={{ margin: "3px 0 0", fontSize: "13px", color: "var(--ink-secondary)" }}>
                Public visitors see the sector Atlas and a 4-company preview. A free Brand account
                unlocks full search, pagination, individual live checks, and B2B pitch briefs.
              </p>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <Link href="/sign-up?redirect_url=/explore" className="btn btn-primary btn-sm">
              Create Free Account <ArrowRight size={13} />
            </Link>
            <Link href="/sign-in?redirect_url=/explore" className="btn btn-secondary btn-sm">
              Sign In
            </Link>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-label="Dismiss notice"
              onClick={() => setAuthGateReason(null)}
            >
              <X size={14} />
            </button>
          </div>
        </section>
      )}

      {/* Inline Pilot / Pro Soft Paywall Banner (Signed-in Free accounts) */}
      {isAuthenticated && !isPaid && paywallReason && (
        <section
          className="sheet"
          style={{
            padding: "18px 22px",
            borderColor: "#d9b474",
            background: "var(--bg-warn)",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "14px",
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", gap: "10px", maxWidth: "620px" }}>
            <Lock size={16} color="#A15C07" style={{ marginTop: "3px", flexShrink: 0 }} />
            <div>
              <strong style={{ fontSize: "14px", color: "var(--ink-primary)" }}>
                Pilot &amp; Pro Plan Feature
              </strong>
              <p style={{ margin: "3px 0 0", fontSize: "13px", color: "var(--ink-secondary)" }}>
                {paywallReason}
              </p>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <Link href="/app" className="btn btn-primary btn-sm">
              Upgrade to Distribution Pilot <ArrowRight size={13} />
            </Link>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-label="Dismiss notice"
              onClick={() => setPaywallReason(null)}
            >
              <X size={14} />
            </button>
          </div>
        </section>
      )}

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
              onFocus={() => {
                if (!isAuthenticated) {
                  promptAuthGate("Sign in free to search across all 48,763 company names, descriptions & URLs.");
                }
              }}
              onChange={(e) => {
                if (!isAuthenticated) {
                  promptAuthGate("Sign in free to search across all 48,763 company names, descriptions & URLs.");
                  return;
                }
                setQueryInput(e.target.value);
              }}
              placeholder={
                isAuthenticated
                  ? "Free-text search across 48,763 names, descriptions & URLs (e.g. robotics, chemical, drone, erp)..."
                  : "Sign in free to search across 48,763 names, descriptions & URLs..."
              }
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

          {(debouncedQuery || selectedCategory !== "all" || selectedSource !== "all" || liveOnly) && (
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
                onClick={() => {
                  if (!isAuthenticated) {
                    promptAuthGate(`Sign in free to search "${term}" across all 48,763 companies.`);
                    return;
                  }
                  setQueryInput(term);
                }}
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
                    if (!isAuthenticated && src.key !== "all") {
                      promptAuthGate(`Sign in free to filter by ${src.label} companies.`);
                      return;
                    }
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
            <span className="kicker">
              Visual Category Atlas — Click Any Sector to Filter
            </span>
          </div>
          <span className="font-mono" style={{ fontSize: "12px", color: "var(--ink-muted)" }}>
            {summary.totalMatches.toLocaleString()} matching companies across{" "}
            {summary.categories.length} sectors
          </span>
        </div>

        {/* Proportional Sector Grid (wider minmax + minWidth:0 prevents long label overflow) */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(215px, 1fr))",
            gap: "10px",
          }}
        >
          {summary.categories.map((cat) => {
            const isSelected = selectedCategory === cat.category;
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
                  minWidth: 0,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    gap: "10px",
                    minWidth: 0,
                  }}
                >
                  <span
                    title={cat.category}
                    style={{
                      fontSize: "13px",
                      fontWeight: 600,
                      color: isSelected ? "var(--accent-forest)" : "var(--ink-primary)",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      minWidth: 0,
                      flex: "1 1 auto",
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
                    : "Showing companies in this sector:"}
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
                        if (!isAuthenticated) {
                          promptAuthGate(
                            `Sign in free to drill into the "${sub.label}" sub-cluster.`
                          );
                          return;
                        }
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
                {isOperator ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={creatingCampaign}
                    onClick={launchCampaignFromPreview}
                  >
                    {creatingCampaign ? "Creating Campaign..." : "Turn Into Live Campaign in Ops Desk"}
                    <ArrowRight size={14} />
                  </button>
                ) : (
                  <Link href="/#start" className="btn btn-primary btn-sm">
                    Request Verified YouTube Shortlist for {previewCompany.name}
                    <ArrowRight size={14} />
                  </Link>
                )}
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
              {isAuthenticated
                ? `Showing ${data.companies.length} of ${data.total.toLocaleString()} results · Page ${data.page} of ${data.totalPages.toLocaleString()}`
                : `Previewing first ${data.companies.length} of ${data.total.toLocaleString()} indexed companies · Sign in free for full access`}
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
                {isAuthenticated && isPaid ? <Activity size={13} /> : <Lock size={13} />} Check Top
                8 Still Active
                {isAuthenticated && !isPaid && (
                  <span
                    className="font-mono"
                    style={{
                      fontSize: "10px",
                      textTransform: "uppercase",
                      padding: "1px 5px",
                      borderRadius: "4px",
                      background: "var(--bg-warn)",
                      color: "var(--accent-amber)",
                      border: "1px solid #ecd29c",
                    }}
                  >
                    Pilot
                  </span>
                )}
              </>
            )}
          </button>
        </div>

        {/* Company Cards Grid */}
        {loading ? (
          <div className="sheet" style={{ padding: "40px", textAlign: "center", color: "var(--ink-muted)" }}>
            <Loader2 size={20} /> Querying Company Atlas...
          </div>
        ) : data.companies.length === 0 ? (
          <div className="sheet" style={{ padding: "36px", textAlign: "center" }}>
            <h3 style={{ fontSize: "20px" }}>No matching companies</h3>
            <p style={{ color: "var(--ink-secondary)", fontSize: "14px" }}>
              Try a broader keyword or clear the active category/source/Live Only filter.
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

                      <span className="badge" style={{ flexShrink: 0 }}>
                        {company.category}
                      </span>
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
                            {isAuthenticated ? <Globe size={12} /> : <Lock size={11} />}{" "}
                            {ping ? "Re-check" : "Check Live"}
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ height: "28px", fontSize: "12px" }}
                        onClick={() => openPitchPreview(company)}
                      >
                        {isAuthenticated ? <Sparkles size={12} /> : <Lock size={11} />} Pitch
                        Strategy
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Pagination (Authenticated) OR Option A Conversion Banner (Public Teaser) */}
        {isAuthenticated ? (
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
        ) : (
          <div style={{ position: "relative", marginTop: "4px" }}>
            {/* Blurred Ghost Preview Row (signals locked records right beneath the 4 crisp sample cards) */}
            <div
              aria-hidden="true"
              className="grid-2"
              style={{
                gap: "16px",
                filter: "blur(6px)",
                opacity: 0.48,
                pointerEvents: "none",
                userSelect: "none",
              }}
            >
              {[
                {
                  name: "Industrial Telemetry Systems",
                  domain: "locked-company-record.io",
                  cat: selectedCategory === "all" ? "Manufacturing" : selectedCategory,
                  desc: "Automated PLC anomaly detection, edge sensor monitoring, and enterprise predictive maintenance workflows for mid-market plants.",
                },
                {
                  name: "Autonomous Field Operations",
                  domain: "locked-company-record.com",
                  cat: selectedCategory === "all" ? "Software" : selectedCategory,
                  desc: "B2B workflow orchestration and verified technical distribution software serving operations leaders across North America.",
                },
              ].map((ghost, i) => (
                <article
                  key={i}
                  className="sheet"
                  style={{
                    padding: "20px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    gap: "12px",
                    minHeight: "190px",
                  }}
                >
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
                      <div>
                        <div style={{ fontSize: "19px", fontFamily: "var(--font-serif)", fontWeight: 500 }}>
                          {ghost.name}
                        </div>
                        <div className="font-mono" style={{ fontSize: "11.5px", color: "var(--accent-forest)" }}>
                          {ghost.domain}
                        </div>
                      </div>
                      <span className="badge">{ghost.cat}</span>
                    </div>
                    <p style={{ margin: "10px 0 0", fontSize: "13.5px", color: "var(--ink-secondary)" }}>
                      {ghost.desc}
                    </p>
                  </div>
                  <div
                    style={{
                      paddingTop: "10px",
                      borderTop: "1px solid var(--border-hairline)",
                      display: "flex",
                      justifyContent: "space-between",
                    }}
                  >
                    <span className="badge badge-verified">Wellfound</span>
                    <span className="btn btn-secondary btn-sm" style={{ height: "28px", fontSize: "12px" }}>
                      Pitch Strategy
                    </span>
                  </div>
                </article>
              ))}
            </div>

            {/* Frosted Gradient + Centered Editorial Sign-Up Wall */}
            <div
              style={{
                position: "absolute",
                inset: "-8px 0 0 0",
                background:
                  "linear-gradient(180deg, rgba(250,249,246,0.22) 0%, rgba(250,249,246,0.88) 42%, rgba(250,249,246,0.98) 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "16px",
              }}
            >
              <div
                className="sheet"
                style={{
                  padding: "26px 30px",
                  maxWidth: "560px",
                  width: "100%",
                  textAlign: "center",
                  borderColor: "var(--accent-forest)",
                  boxShadow: "0 16px 40px -16px rgba(20, 20, 19, 0.16)",
                  display: "grid",
                  gap: "10px",
                  justifyItems: "center",
                }}
              >
                <span className="badge badge-verified">
                  <Lock size={11} /> Previewing 4 of {data.total.toLocaleString()} Companies
                </span>
                <h3 style={{ fontSize: "24px", lineHeight: 1.2 }}>
                  Sign in free to unlock all {data.total.toLocaleString()} companies
                </h3>
                <p style={{ margin: 0, fontSize: "13.5px", color: "var(--ink-secondary)", maxWidth: "460px" }}>
                  Create a free Brand account for full keyword search, sub-sector filters, live
                  website checks, and instant B2B YouTube pitch angles. Upgrade to a Pilot anytime
                  for bulk verification and vetted creator shortlists.
                </p>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", justifyContent: "center", marginTop: "6px" }}>
                  <Link href="/sign-up?redirect_url=/explore" className="btn btn-primary btn-sm">
                    Create Free Brand Account <ArrowRight size={13} />
                  </Link>
                  <Link href="/sign-in?redirect_url=/explore" className="btn btn-secondary btn-sm">
                    Sign In
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
