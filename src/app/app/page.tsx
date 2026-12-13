import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  FileCheck2,
  Lock,
  Radio,
  Shield,
  Sparkles,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import { repo } from "@/db/repository";
import { requireCustomerPage } from "@/lib/auth";
import { formatCurrency } from "@/lib/format";
import { computeCampaignRoi } from "@/services/operations";

export const dynamic = "force-dynamic";

const GENERIC_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "icloud.com",
  "proton.me",
  "protonmail.com",
  "aol.com",
]);

function extractDomain(raw: string): string {
  try {
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    return new URL(normalized).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

export default async function CustomerWorkspacePage(context: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const viewer = await requireCustomerPage("/app");
  const sp = await context.searchParams;

  const [allCampaigns, allDeals] = await Promise.all([
    repo.listCampaigns(),
    repo.listDeals(),
  ]);

  const emailDomain = viewer.email?.split("@")[1]?.toLowerCase() || "";
  const hasCompanyDomain = Boolean(emailDomain && !GENERIC_EMAIL_DOMAINS.has(emailDomain));

  const visibleCampaigns = allCampaigns
    .filter((campaign) => {
      if (viewer.isOperator) return true;
      const cDeals = allDeals.filter((d) => d.campaignId === campaign.id);
      const emailMatchedInDeal =
        Boolean(viewer.email) &&
        cDeals.some(
          (d) => d.contractTerms?.brandContactEmail?.toLowerCase() === viewer.email
        );
      const domainMatched =
        hasCompanyDomain && extractDomain(campaign.brandUrl) === emailDomain;
      return emailMatchedInDeal || domainMatched;
    })
    .map((campaign) => {
      const cDeals = allDeals.filter((d) => d.campaignId === campaign.id);
      return {
        ...campaign,
        dealsCount: cDeals.length,
        roi: computeCampaignRoi(cDeals),
      };
    });

  const planLabel = viewer.isOperator
    ? "Operator Preview"
    : viewer.plan === "pro"
      ? "Pro Plan"
      : viewer.plan === "pilot"
        ? "Active Pilot"
        : "Brand Workspace";

  return (
    <div>
      <Navbar />
      <main
        className="container"
        style={{ paddingTop: "36px", paddingBottom: "84px", display: "grid", gap: "28px" }}
      >
        {sp.notice === "operator_only" && (
          <div className="callout callout-warn">
            <strong>Internal tool restricted.</strong> You are signed in with a client workspace
            account. Your active campaigns, vetted shortlists, and live ROI are below.
          </div>
        )}

        {/* Header */}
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
            <span className="kicker">Client Workspace · {planLabel}</span>
            <h1 style={{ fontSize: "36px", marginTop: "6px", lineHeight: 1.12 }}>
              Welcome back, {viewer.name || "Partner"}
            </h1>
            <p style={{ margin: "8px 0 0", color: "var(--ink-secondary)", maxWidth: "660px" }}>
              Review audited industry voice shortlists, approve creator placements, and monitor
              live video views, buyer comments, and attributed demos.
            </p>
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <Link href="/#start" className="btn btn-primary btn-sm">
              <FileCheck2 size={14} /> Request New Shortlist
            </Link>
            {viewer.isOperator && (
              <>
                <Link href="/explore" className="btn btn-secondary btn-sm">
                  <Compass size={14} /> Company Atlas
                </Link>
                <Link href="/ops" className="btn btn-secondary btn-sm">
                  <Shield size={14} /> Operator Desk
                </Link>
              </>
            )}
          </div>
        </section>

        {/* Active Campaigns Section */}
        <section className="sheet" style={{ padding: "24px 26px", display: "grid", gap: "16px" }}>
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
              <span className="kicker">Your Campaigns</span>
              <h2 style={{ fontSize: "24px", marginTop: "4px" }}>
                Active Distribution &amp; Shortlist Portals
              </h2>
            </div>
            <span className="font-mono" style={{ fontSize: "12px", color: "var(--ink-muted)" }}>
              Signed in as {viewer.email || "member"}
            </span>
          </div>

          {visibleCampaigns.length === 0 ? (
            <div
              className="sheet-subtle"
              style={{
                padding: "24px",
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "16px",
              }}
            >
              <div style={{ maxWidth: "560px" }}>
                <h3 style={{ fontSize: "19px" }}>No live sponsorship campaigns yet</h3>
                <p style={{ margin: "6px 0 0", fontSize: "13.5px", color: "var(--ink-secondary)" }}>
                  Request a verified YouTube shortlist to start your first 3-voice pilot. Once
                  audited, your creator shortlist, 1-click approvals, and live demo attribution
                  appear right here.
                </p>
              </div>
              <Link href="/#start" className="btn btn-primary btn-sm">
                Request Verified Shortlist <ArrowRight size={13} />
              </Link>
            </div>
          ) : (
            <div className="grid-2" style={{ gap: "16px" }}>
              {visibleCampaigns.map((c) => (
                <article
                  key={c.id}
                  className="sheet-subtle"
                  style={{ padding: "18px 20px", display: "grid", gap: "10px" }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: "10px",
                    }}
                  >
                    <div>
                      <span className="kicker-muted">{c.industry}</span>
                      <h3 style={{ fontSize: "20px", marginTop: "2px" }}>{c.brandName}</h3>
                    </div>
                    <span className="badge badge-verified">{c.status}</span>
                  </div>

                  <p style={{ margin: 0, fontSize: "13px", color: "var(--ink-secondary)" }}>
                    {c.targetBuyer}
                  </p>

                  <div
                    className="font-mono"
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "14px",
                      fontSize: "12px",
                      color: "var(--ink-secondary)",
                    }}
                  >
                    <span>Budget: {formatCurrency(c.budgetCents)}</span>
                    <span>Voices: {c.dealsCount}</span>
                    <span>Views: {c.roi.totalViews.toLocaleString()}</span>
                    <span>Demos/Leads: {c.roi.totalConversions}</span>
                  </div>

                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", paddingTop: "4px" }}>
                    <Link href={`/c/${c.clientToken}`} className="btn btn-primary btn-sm">
                      Open Campaign Portal <ArrowRight size={13} />
                    </Link>
                    {viewer.isOperator && (
                      <Link href={`/ops/campaigns/${c.id}`} className="btn btn-secondary btn-sm">
                        Manage in Ops
                      </Link>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Next Actions Strip */}
        <section className="grid-2" style={{ gap: "18px" }}>
          <div className="sheet" style={{ padding: "22px", display: "grid", gap: "8px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="kicker-muted">Strategy Tool</span>
              <Sparkles size={15} color="#14532D" />
            </div>
            <h2 style={{ fontSize: "20px" }}>Preview a B2B Pitch Strategy</h2>
            <p style={{ margin: 0, fontSize: "13.5px", color: "var(--ink-secondary)" }}>
              Paste any product URL to map target decision-makers, messaging guardrails, and
              recommended niche voice archetypes.
            </p>
            <div style={{ marginTop: "6px" }}>
              <Link href="/#strategy-preview" className="btn btn-secondary btn-sm">
                Open Strategy Preview <ArrowRight size={13} />
              </Link>
            </div>
          </div>

          <div
            className="sheet"
            style={{
              padding: "22px",
              display: "grid",
              gap: "8px",
              borderColor: viewer.isPaid ? "var(--accent-forest)" : "var(--border-strong)",
              background: viewer.isPaid ? "var(--bg-tint)" : "var(--bg-surface)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="kicker">
                {viewer.isPaid ? "Active · Verified Distribution" : "3-Voice Distribution Pilot"}
              </span>
              {viewer.isPaid ? (
                <Radio size={15} color="#14532D" />
              ) : (
                <Lock size={15} color="#A15C07" />
              )}
            </div>
            <h2 style={{ fontSize: "20px" }}>Turnkey Creator Sourcing &amp; Attribution</h2>
            <p style={{ margin: 0, fontSize: "13.5px", color: "var(--ink-secondary)" }}>
              YouTube transcript &amp; comment buyer-density audits, 1-page e-sign contracts,
              48-hour factual accuracy review, and tracked demo attribution.
            </p>
            <div style={{ marginTop: "6px", display: "flex", alignItems: "center", gap: "10px" }}>
              <Link href="/#start" className="btn btn-primary btn-sm">
                {viewer.isPaid ? "Launch New Campaign" : "Start 3-Voice Pilot"}
                <ArrowRight size={13} />
              </Link>
              {viewer.isPaid && (
                <span className="font-mono" style={{ fontSize: "11.5px", color: "var(--accent-forest)", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                  <CheckCircle2 size={13} /> Enabled
                </span>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
