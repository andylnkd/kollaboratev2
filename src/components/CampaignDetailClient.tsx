"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FilePlus2,
  Loader2,
  PlayCircle,
  Plus,
} from "lucide-react";
import type { CampaignRecord, DealStage, VoiceRecord } from "@/db/schema";
import type { EnrichedDeal } from "@/db/repository";
import { DEAL_STAGES, formatCurrency, formatNumber } from "@/lib/format";

interface Props {
  campaign: CampaignRecord;
  initialDeals: EnrichedDeal[];
  voices: VoiceRecord[];
  appUrl: string;
}

export default function CampaignDetailClient({
  campaign,
  initialDeals,
  voices,
  appUrl,
}: Props) {
  const [deals, setDeals] = useState<EnrichedDeal[]>(initialDeals);
  const [copied, setCopied] = useState<string | null>(null);
  const [showCreateDeal, setShowCreateDeal] = useState(false);

  // Create Deal + Contract form state
  const [selectedVoiceId, setSelectedVoiceId] = useState(voices[0]?.id || "");
  const [deliverableFormat, setDeliverableFormat] = useState(
    "3-Minute Technical Integration in Dedicated Video"
  );
  const [deliverableDetails, setDeliverableDetails] = useState(
    `Walk through a real operational bottleneck relevant to ${campaign.targetBuyer}, showing ${campaign.brandName} in action with tracked link in top 2 lines of description.`
  );
  const [publishDeadline, setPublishDeadline] = useState(() => {
    const d = new Date(Date.now() + 14 * 86_400_000);
    return d.toISOString().slice(0, 10);
  });
  const [baseFeeDollars, setBaseFeeDollars] = useState("1200");
  const [bonusDollars, setBonusDollars] = useState("150");
  const [usageRights, setUsageRights] = useState(true);
  const [creatingDeal, setCreatingDeal] = useState(false);

  // Inline conversion logging & video verification
  const [busyDealId, setBusyDealId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const clientPortalUrl = `${appUrl}/c/${campaign.clientToken}`;

  function copy(key: string, val: string) {
    navigator.clipboard.writeText(val);
    setCopied(key);
    setTimeout(() => setCopied(null), 1800);
  }

  async function createDeal(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedVoiceId) return;
    setCreatingDeal(true);
    setStatusNotice(null);
    try {
      const res = await fetch("/api/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId: campaign.id,
          voiceId: selectedVoiceId,
          deliverableFormat,
          deliverableDetails,
          publishDeadline,
          baseFeeCents: Math.round(Number(baseFeeDollars || 0) * 100),
          performanceBonusCents: Math.round(Number(bonusDollars || 0) * 100),
          usageRightsGranted: usageRights,
          destinationUrl: campaign.brandUrl,
        }),
      });
      const data = await res.json();
      if (res.ok && data.deal) {
        setDeals((prev) => [data.deal, ...prev]);
        setShowCreateDeal(false);
        setStatusNotice(
          `Created Magic Deal Room & 1-page B2B Contract for ${data.deal.voice.name}.`
        );
      }
    } finally {
      setCreatingDeal(false);
    }
  }

  async function updateStage(deal: EnrichedDeal, stage: DealStage) {
    setBusyDealId(deal.id);
    try {
      const res = await fetch(`/api/deals/${deal.magicToken}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_stage", stage, followUpDays: 3 }),
      });
      const data = await res.json();
      if (res.ok && data.deal) {
        setDeals((prev) => prev.map((d) => (d.id === deal.id ? data.deal : d)));
      }
    } finally {
      setBusyDealId(null);
    }
  }

  async function approveFactualDraft(deal: EnrichedDeal) {
    setBusyDealId(deal.id);
    try {
      const res = await fetch(`/api/deals/${deal.magicToken}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "factual_review",
          decision: "approved",
          notes: "Technical claims & compliance guardrails verified.",
        }),
      });
      const data = await res.json();
      if (res.ok && data.deal) {
        setDeals((prev) => prev.map((d) => (d.id === deal.id ? data.deal : d)));
        setStatusNotice(`Approved factual accuracy for ${deal.voice.name}.`);
      }
    } finally {
      setBusyDealId(null);
    }
  }

  async function refreshVideoStats(deal: EnrichedDeal) {
    if (!deal.liveVideoUrl) return;
    setBusyDealId(deal.id);
    try {
      const res = await fetch(`/api/deals/${deal.magicToken}/verify-video`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoUrl: deal.liveVideoUrl }),
      });
      const data = await res.json();
      if (res.ok && data.deal) {
        setDeals((prev) => prev.map((d) => (d.id === deal.id ? data.deal : d)));
        setStatusNotice(
          `Refreshed YouTube stats for ${deal.voice.name}: ${data.verification.viewCount.toLocaleString()} views.`
        );
      }
    } finally {
      setBusyDealId(null);
    }
  }

  async function logDemoConversion(deal: EnrichedDeal) {
    setBusyDealId(deal.id);
    try {
      const res = await fetch("/api/webhooks/conversion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mentionCode: deal.mentionCode,
          eventType: "demo_booked",
          source: "mention_code",
          notes: `Logged qualified B2B demo attributed to ${deal.voice.name} (${deal.mentionCode})`,
        }),
      });
      if (res.ok) {
        const refreshed = await fetch(`/api/deals/${deal.magicToken}`).then((r) => r.json());
        if (refreshed.deal) {
          setDeals((prev) => prev.map((d) => (d.id === deal.id ? refreshed.deal : d)));
          setStatusNotice(`Attributed +1 booked demo to ${deal.voice.name}.`);
        }
      }
    } finally {
      setBusyDealId(null);
    }
  }

  return (
    <div style={{ display: "grid", gap: "24px" }}>
      {/* Campaign Header */}
      <section className="sheet" style={{ padding: "26px 28px" }}>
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
            <Link href="/ops" style={{ fontSize: "12.5px", color: "var(--ink-muted)" }}>
              ← Back to Operator Desk
            </Link>
            <h1 style={{ fontSize: "34px", marginTop: "6px" }}>{campaign.brandName}</h1>
            <p style={{ margin: "6px 0 0", color: "var(--ink-secondary)", fontSize: "14px", maxWidth: "740px" }}>
              <strong>Target Buyer:</strong> {campaign.targetBuyer}
            </p>
            <p style={{ margin: "4px 0 0", color: "var(--ink-secondary)", fontSize: "14px", maxWidth: "740px" }}>
              <strong>Specific Pitch Style:</strong> {campaign.pitchStyle}
            </p>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => copy("client", clientPortalUrl)}
            >
              <Copy size={13} /> {copied === "client" ? "Client Link Copied" : "Copy Client Portal"}
            </button>
            <Link href={`/c/${campaign.clientToken}`} className="btn btn-ghost btn-sm">
              Open Client View <ExternalLink size={12} />
            </Link>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowCreateDeal(!showCreateDeal)}
            >
              <FilePlus2 size={14} /> New Deal &amp; Contract
            </button>
          </div>
        </div>

        {/* Guardrails */}
        {(campaign.doSay.length > 0 || campaign.neverSay.length > 0) && (
          <div className="grid-2" style={{ marginTop: "18px", gap: "14px" }}>
            <div className="sheet-subtle" style={{ padding: "12px 14px", fontSize: "13px" }}>
              <span className="kicker">Do Say (Technical Truths)</span>
              <ul style={{ margin: "6px 0 0", paddingLeft: "18px" }}>
                {campaign.doSay.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
            <div className="sheet-subtle" style={{ padding: "12px 14px", fontSize: "13px" }}>
              <span className="kicker" style={{ color: "var(--accent-danger)" }}>
                Never Say (Compliance Guardrails)
              </span>
              <ul style={{ margin: "6px 0 0", paddingLeft: "18px" }}>
                {campaign.neverSay.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      {statusNotice && <div className="callout callout-success">{statusNotice}</div>}

      {/* Create Deal + 1-Page Contract Drawer */}
      {showCreateDeal && (
        <form
          onSubmit={createDeal}
          className="sheet"
          style={{ padding: "24px", display: "grid", gap: "14px" }}
        >
          <h2 style={{ fontSize: "24px" }}>Generate Deal Room, 1-Page Contract &amp; Tracked Link</h2>

          <div className="grid-3">
            <div>
              <label className="field-label">Select Audited Voice</label>
              <select
                className="select"
                value={selectedVoiceId}
                onChange={(e) => setSelectedVoiceId(e.target.value)}
                required
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({formatNumber(v.subscriberCount)} subs · {v.buyerDensityScore}/100)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Deliverable Format</label>
              <input
                className="input"
                required
                value={deliverableFormat}
                onChange={(e) => setDeliverableFormat(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label">Target Publish Date</label>
              <input
                className="input"
                type="date"
                required
                value={publishDeadline}
                onChange={(e) => setPublishDeadline(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="field-label">Deliverable Scope &amp; Pitch Details</label>
            <textarea
              className="textarea"
              required
              value={deliverableDetails}
              onChange={(e) => setDeliverableDetails(e.target.value)}
            />
          </div>

          <div className="grid-3">
            <div>
              <label className="field-label">Base Fee ($)</label>
              <input
                className="input font-mono"
                type="number"
                required
                value={baseFeeDollars}
                onChange={(e) => setBaseFeeDollars(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label">Demo Bonus ($ per booked demo)</label>
              <input
                className="input font-mono"
                type="number"
                value={bonusDollars}
                onChange={(e) => setBonusDollars(e.target.value)}
              />
            </div>
            <div style={{ display: "flex", alignItems: "flex-end", paddingBottom: "8px" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13.5px" }}>
                <input
                  type="checkbox"
                  checked={usageRights}
                  onChange={(e) => setUsageRights(e.target.checked)}
                />
                Include B2B Clipping &amp; Website Embed Rights
              </label>
            </div>
          </div>

          <div style={{ display: "flex", gap: "10px" }}>
            <button type="submit" className="btn btn-primary" disabled={creatingDeal}>
              {creatingDeal ? (
                <>
                  <Loader2 size={14} /> Generating Contract &amp; Deal Room...
                </>
              ) : (
                "Generate Contract, Talking Points & Deal Link"
              )}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setShowCreateDeal(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Active Deals Operational List */}
      <section style={{ display: "grid", gap: "16px" }}>
        {deals.length === 0 ? (
          <div className="sheet" style={{ padding: "32px", textAlign: "center" }}>
            <h2 style={{ fontSize: "22px" }}>No deals in this campaign yet</h2>
            <p style={{ color: "var(--ink-secondary)", fontSize: "14px" }}>
              Click <strong>New Deal &amp; Contract</strong> above to pair an audited voice with
              this campaign and generate their Magic Deal Room.
            </p>
          </div>
        ) : (
          deals.map((deal) => {
            const dealUrl = `${appUrl}/d/${deal.magicToken}`;
            const trackingUrl = `${appUrl}/go/${deal.trackingCode}`;

            return (
              <article key={deal.id} className="sheet" style={{ padding: "24px" }}>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: "12px",
                  }}
                >
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <h2 style={{ fontSize: "24px" }}>{deal.voice.name}</h2>
                      <span className="font-mono" style={{ fontSize: "12px", color: "var(--ink-muted)" }}>
                        {deal.voice.handle} · {formatNumber(deal.voice.subscriberCount)} subs
                      </span>
                      <span className="badge badge-verified">
                        Buyer Density {deal.voice.buyerDensityScore}/100
                      </span>
                      {deal.signerAudit && (
                        <span className="badge badge-verified">Signed (ESIGN)</span>
                      )}
                    </div>
                    <p style={{ margin: "6px 0 0", fontSize: "13.5px", color: "var(--ink-secondary)" }}>
                      {deal.contractTerms.deliverableFormat} ·{" "}
                      <strong>{formatCurrency(deal.contractTerms.baseFeeCents)}</strong>
                      {deal.contractTerms.performanceBonusCents > 0
                        ? ` + ${formatCurrency(deal.contractTerms.performanceBonusCents)}/demo`
                        : ""}{" "}
                      · Target: {deal.contractTerms.publishDeadline}
                    </p>
                  </div>

                  {/* Stage Selector */}
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <select
                      className="select"
                      style={{ width: "175px", padding: "6px 10px", fontSize: "13px" }}
                      value={deal.stage}
                      disabled={busyDealId === deal.id}
                      onChange={(e) => updateStage(deal, e.target.value as DealStage)}
                    >
                      {DEAL_STAGES.map((st) => (
                        <option key={st.key} value={st.key}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => copy(`deal-${deal.id}`, dealUrl)}
                    >
                      <Copy size={13} /> {copied === `deal-${deal.id}` ? "Copied" : "Copy Deal Link"}
                    </button>
                    <Link href={`/d/${deal.magicToken}`} className="btn btn-primary btn-sm">
                      Open Deal Room
                    </Link>
                  </div>
                </div>

                {/* Outreach Draft Box */}
                <div className="sheet-subtle" style={{ marginTop: "14px", padding: "14px" }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "10px",
                      marginBottom: "6px",
                    }}
                  >
                    <span className="kicker-muted">
                      Outreach Email Draft · Subject: {deal.outreachSubject}
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() =>
                        copy(
                          `email-${deal.id}`,
                          `Subject: ${deal.outreachSubject}\n\n${deal.outreachEmailDraft}\n\nDeal Room: ${dealUrl}`
                        )
                      }
                    >
                      <Copy size={12} />{" "}
                      {copied === `email-${deal.id}` ? "Copied Email" : "Copy Email"}
                    </button>
                  </div>
                  <p style={{ margin: 0, fontSize: "13px", color: "var(--ink-secondary)" }}>
                    {deal.outreachEmailDraft}
                  </p>
                </div>

                {/* Factual Review Pending Banner */}
                {deal.factualReviewStatus === "pending" && deal.draftSubmissionUrl && (
                  <div
                    className="callout callout-warn"
                    style={{
                      marginTop: "12px",
                      display: "flex",
                      flexWrap: "wrap",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "12px",
                    }}
                  >
                    <div>
                      <strong>48h Factual Check Pending:</strong>{" "}
                      <a
                        href={deal.draftSubmissionUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{ textDecoration: "underline" }}
                      >
                        {deal.draftSubmissionUrl}
                      </a>
                      {deal.draftNotes ? ` — ${deal.draftNotes}` : ""}
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busyDealId === deal.id}
                      onClick={() => approveFactualDraft(deal)}
                    >
                      <CheckCircle2 size={14} /> Approve Technical Accuracy
                    </button>
                  </div>
                )}

                {/* Measurement & Verification Footer */}
                <div
                  style={{
                    marginTop: "14px",
                    paddingTop: "14px",
                    borderTop: "1px solid var(--border-hairline)",
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                    fontSize: "12.5px",
                  }}
                >
                  <div className="font-mono" style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
                    <span>
                      Link:{" "}
                      <a href={trackingUrl} target="_blank" rel="noreferrer" style={{ color: "var(--accent-forest)" }}>
                        /go/{deal.trackingCode}
                      </a>
                    </span>
                    <span>Code: {deal.mentionCode}</span>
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

                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <a
                      href={`/api/deals/${deal.magicToken}/pdf`}
                      className="btn btn-ghost btn-sm"
                    >
                      <Download size={13} /> PDF
                    </a>
                    {deal.liveVideoUrl && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busyDealId === deal.id}
                        onClick={() => refreshVideoStats(deal)}
                      >
                        <PlayCircle size={13} /> Refresh YouTube Stats
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busyDealId === deal.id}
                      onClick={() => logDemoConversion(deal)}
                    >
                      <Plus size={13} /> Log Attributed Demo
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
