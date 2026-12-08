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

  // Scope visible campaigns strictly to this customer's account/domain (or show all when operator previews /app)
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
        : "Free Explorer";

  return (
    <div>
      <Navbar />
      <main
        className="container"
        style={{ paddingTop: "36px", paddingBottom: "84px", display: "grid", gap: "28px" }}
      >
        {sp.notice === "operator_only" && (
          <div className="callout callout-warn">
            <strong>Operator Desk is restricted.</strong> You are signed in with a client workspace
            account. Your active campaigns, company explorer, and pitch tools are available below.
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
              Explore 48,763 indexed companies with live website verification, preview B2B pitch
              strategies, and monitor verified industry voice campaigns in one place.
            </p>
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <Link href="/explore" className="btn btn-primary btn-sm">
              <Compass size={14} /> Open Full 48k Explorer
            </Link>
            {viewer.isOperator && (
              <Link href="/ops" className="btn btn-secondary btn-sm">
                <Shield size={14} /> Switch to Operator Desk
              </Link>
            )}
          </div>
        </section>

        {/* Quick Capabilities Strip */}
        <section className="grid-3" style={{ gap: "16px" }}>
          <div className="sheet" style={{ padding: "20px", display: "grid", gap: "8px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="kicker-muted">Unlocked · Free Account</span>
              <CheckCircle2 size={15} color="#14532D" />
            </div>
            <h2 style={{ fontSize: "20px" }}>48,763-Company Atlas</h2>
            <p style={{ margin: 0, fontSize: "13.5px", color: "var(--ink-secondary)" }}>
              Full keyword search, sub-sector clusters, live site health checks, and instant B2B
              pitch previews.
            </p>
            <div style={{ marginTop: "4px" }}>
              <Link href="/explore" className="btn btn-secondary btn-sm">
                Browse Atlas <ArrowRight size={13} />
              </Link>
            </div>
          </div>

          <div className="sheet" style={{ padding: "20px", display: "grid", gap: "8px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="kicker-muted">Unlocked · Free Account</span>
              <Sparkles size={15} color="#14532D" />
            </div>
            <h2 style={{ fontSize: "20px" }}>B2B Pitch Strategy</h2>
            <p style={{ margin: 0, fontSize: "13.5px", color: "var(--ink-secondary)" }}>
              Paste any product URL to map target buyers, practitioner pitch angles, and talking
              point guardrails.
            </p>
            <div style={{ marginTop: "4px" }}>
              <Link href="/#strategy-preview" className="btn btn-secondary btn-sm">
                Run URL Analyzer <ArrowRight size={13} />
              </Link>
            </div>
          </div>

          <div
            className="sheet"
            style={{
              padding: "20px",
              display: "grid",
              gap: "8px",
              borderColor: viewer.isPaid ? "var(--accent-forest)" : "var(--border-strong)",
              background: viewer.isPaid ? "var(--bg-tint)" : "var(--bg-surface)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="kicker">
                {viewer.isPaid ? "Active · Verified Distribution" : "Pilot / Pro Upgrade"}
              </span>
              {viewer.isPaid ? (
                <Radio size={15} color="#14532D" />
              ) : (
                <Lock size={15} color="#A15C07" />
              )}
            </div>
            <h2 style={{ fontSize: "20px" }}>Verified Voice Shortlists</h2>
            <p style={{ margin: 0, fontSize: "13.5px", color: "var(--ink-secondary)" }}>
              YouTube transcript &amp; comment buyer-density audits, 1-page ESIGN contracts, and
              tracked plant/buyer demo attribution.
            </p>
            <div style={{ marginTop: "4px" }}>
              <Link href="/#start" className="btn btn-primary btn-sm">
                {viewer.isPaid ? "Request New Shortlist" : "Activate Distribution Pilot"}
                <ArrowRight size={13} />
              </Link>
            </div>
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
                <h3 style={{ fontSize: "19px" }}>No live sponsorship campaigns linked yet</h3>
                <p style={{ margin: "6px 0 0", fontSize: "13.5px", color: "var(--ink-secondary)" }}>
                  When you launch a Kollaborate pilot, your vetted YouTube shortlists, 1-click
                  approval portal, and live video &amp; demo attribution appear right here.
                </p>
              </div>
              <Link href="/#start" className="btn btn-primary btn-sm">
                <FileCheck2 size={14} /> Request Verified Shortlist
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
                      Open Client Portal <ArrowRight size={13} />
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
      </main>
    </div>
  );
}
