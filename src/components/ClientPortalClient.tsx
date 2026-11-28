"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Download, ExternalLink, MessageCircle, X } from "lucide-react";
import type { CampaignRecord } from "@/db/schema";
import type { EnrichedDeal } from "@/db/repository";
import { formatCurrency, formatNumber } from "@/lib/format";

interface Props {
  campaign: CampaignRecord;
  initialDeals: EnrichedDeal[];
  roi: {
    totalDeals: number;
    signedCount: number;
    liveCount: number;
    committedSpendCents: number;
    totalViews: number;
    totalVerifiedClicks: number;
    totalDemosBooked: number;
    totalConversions: number;
    costPerDemoCents: number | null;
    ctrPct: number | null;
  };
}

export default function ClientPortalClient({ campaign, initialDeals, roi }: Props) {
  const [deals, setDeals] = useState<EnrichedDeal[]>(initialDeals);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function setApproval(deal: EnrichedDeal, decision: "approved" | "skipped") {
    setBusyId(deal.id);
    try {
      const res = await fetch(`/api/deals/${deal.magicToken}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "client_approval", decision }),
      });
      const data = await res.json();
      if (res.ok && data.deal) {
        setDeals((prev) => prev.map((d) => (d.id === deal.id ? data.deal : d)));
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div style={{ display: "grid", gap: "24px" }}>
      {/* Executive Header */}
      <section className="sheet" style={{ padding: "28px 32px" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "16px",
          }}
        >
          <div>
            <span className="kicker">Client Campaign Portal · {campaign.industry}</span>
            <h1 style={{ fontSize: "34px", marginTop: "8px", lineHeight: 1.12 }}>
              {campaign.brandName}
            </h1>
            <p style={{ margin: "8px 0 0", color: "var(--ink-secondary)", maxWidth: "700px" }}>
              <strong>Pitch Style:</strong> {campaign.pitchStyle}
            </p>
          </div>
          <span className="badge badge-verified">Budget: {formatCurrency(campaign.budgetCents)}</span>
        </div>

        {/* Live ROI Telemetry Strip */}
        <div className="grid-4" style={{ marginTop: "24px" }}>
          <div className="metric-cell">
            <div className="kicker-muted">Committed Spend</div>
            <div className="metric-value">{formatCurrency(roi.committedSpendCents)}</div>
            <div className="metric-sub">
              {roi.signedCount} signed · {roi.liveCount} live
            </div>
          </div>
          <div className="metric-cell">
            <div className="kicker-muted">Tracked Video Views</div>
            <div className="metric-value">{formatNumber(roi.totalViews)}</div>
            <div className="metric-sub">Queried via YouTube API</div>
          </div>
          <div className="metric-cell">
            <div className="kicker-muted">Verified Link Clicks</div>
            <div className="metric-value">{roi.totalVerifiedClicks}</div>
            <div className="metric-sub">
              {roi.ctrPct !== null ? `${roi.ctrPct}% CTR · bot-filtered` : "Bot-filtered redirector"}
            </div>
          </div>
          <div className="metric-cell">
            <div className="kicker-muted">Booked Demos</div>
            <div className="metric-value">{roi.totalDemosBooked}</div>
            <div className="metric-sub">
              {roi.costPerDemoCents
                ? `${formatCurrency(roi.costPerDemoCents)} / demo`
                : "Via Cal.com / mention code"}
            </div>
          </div>
        </div>
      </section>

      {/* Vetted Voice Shortlist & Pipeline */}
      <section className="sheet" style={{ padding: "26px 28px" }}>
        <div style={{ marginBottom: "18px" }}>
          <span className="kicker">Vetted Industry Voices &amp; Deal Status</span>
          <h2 style={{ fontSize: "26px", marginTop: "6px" }}>
            Review buyer-density proof and approve placements in one click.
          </h2>
        </div>

        <div style={{ display: "grid", gap: "16px" }}>
          {deals.map((deal) => (
            <article
              key={deal.id}
              style={{
                border: "1px solid var(--border-hairline)",
                borderRadius: "var(--radius-md)",
                padding: "20px",
                background: "var(--bg-surface)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: "14px",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <h3 style={{ fontSize: "21px" }}>{deal.voice.name}</h3>
                    <span className="font-mono" style={{ fontSize: "12px", color: "var(--ink-muted)" }}>
                      {deal.voice.handle} · {formatNumber(deal.voice.subscriberCount)} subs
                    </span>
                    <span className="badge badge-verified">
                      Buyer Density {deal.voice.buyerDensityScore}/100
                    </span>
                    <span className="badge">{deal.stage.replace("_", " ")}</span>
                  </div>
                  <p style={{ margin: "6px 0 0", fontSize: "13.5px", color: "var(--ink-secondary)" }}>
                    {deal.fitSummary}
                  </p>
                </div>

                {/* 1-Click Client Approval */}
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  {deal.clientApproval === "approved" ? (
                    <span className="badge badge-verified">Client Approved</span>
                  ) : deal.clientApproval === "skipped" ? (
                    <span className="badge badge-danger">Skipped</span>
                  ) : null}

                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={busyId === deal.id || deal.clientApproval === "approved"}
                    onClick={() => setApproval(deal, "approved")}
                  >
                    <Check size={14} /> Approve
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={busyId === deal.id || deal.clientApproval === "skipped"}
                    onClick={() => setApproval(deal, "skipped")}
                  >
                    <X size={14} /> Pass
                  </button>
                </div>
              </div>

              {/* Terms + Live Measurement Row */}
              <div
                className="sheet-subtle"
                style={{
                  marginTop: "14px",
                  padding: "12px 14px",
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "12px",
                  fontSize: "13px",
                }}
              >
                <div>
                  <strong>{deal.contractTerms.deliverableFormat}</strong> · Base{" "}
                  <strong>{formatCurrency(deal.contractTerms.baseFeeCents)}</strong>
                  {deal.contractTerms.performanceBonusCents > 0
                    ? ` + ${formatCurrency(deal.contractTerms.performanceBonusCents)}/demo`
                    : ""}
                </div>
                <div className="font-mono" style={{ fontSize: "12px", display: "flex", gap: "14px", flexWrap: "wrap" }}>
                  <span>
                    Views:{" "}
                    <strong>
                      {deal.latestSnapshot ? deal.latestSnapshot.viewCount.toLocaleString() : "—"}
                    </strong>
                  </span>
                  <span>
                    Clicks: <strong>{deal.verifiedClicks}</strong>
                  </span>
                  <span>
                    Demos: <strong>{deal.demosBooked}</strong>
                  </span>
                </div>
              </div>

              {/* Live Buyer Questions Captured from Shoutout Comments */}
              {deal.latestSnapshot && deal.latestSnapshot.buyerQuestions.length > 0 && (
                <div
                  style={{
                    marginTop: "12px",
                    padding: "12px 14px",
                    border: "1px solid #c5decb",
                    background: "var(--bg-tint)",
                    borderRadius: "var(--radius-sm)",
                    fontSize: "13px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      fontWeight: 600,
                      color: "var(--accent-forest)",
                      marginBottom: "6px",
                    }}
                  >
                    <MessageCircle size={14} /> Live Buyer Questions Spotted in Video Comments
                  </div>
                  {deal.latestSnapshot.buyerQuestions.map((q) => (
                    <div key={q.text} style={{ marginTop: "6px" }}>
                      “{q.text}”{" "}
                      <span className="font-mono" style={{ fontSize: "11px", color: "var(--ink-muted)" }}>
                        — {q.author} ({q.signal})
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Footer links */}
              <div style={{ marginTop: "12px", display: "flex", gap: "14px", fontSize: "12.5px" }}>
                <a
                  href={`/api/deals/${deal.magicToken}/pdf`}
                  style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "var(--accent-forest)", fontWeight: 500 }}
                >
                  <Download size={13} />
                  {deal.signerAudit ? "Signed Agreement PDF" : "Draft Agreement PDF"}
                </a>
                {deal.liveVideoUrl && (
                  <a
                    href={deal.liveVideoUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "var(--ink-secondary)" }}
                  >
                    Watch Published Video <ExternalLink size={12} />
                  </a>
                )}
                <Link
                  href={`/d/${deal.magicToken}`}
                  style={{ color: "var(--ink-muted)", marginLeft: "auto" }}
                >
                  Open Deal Room →
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
