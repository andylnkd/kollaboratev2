"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Loader2,
  Plus,
  SearchCheck,
  ShieldCheck,
} from "lucide-react";
import type {
  ApprovalQueueRecord,
  CampaignRecord,
  LeadRecord,
  VoiceRecord,
} from "@/db/schema";
import type { FollowUpAlert } from "@/services/operations";
import { formatCurrency, formatNumber } from "@/lib/format";
import DecisionInbox, { type LlmUsageSnapshot } from "@/components/DecisionInbox";
import OperatorSubNav from "@/components/OperatorSubNav";

interface CampaignSummary extends CampaignRecord {
  dealsCount: number;
  roi: {
    committedSpendCents: number;
    totalViews: number;
    totalVerifiedClicks: number;
    totalDemosBooked: number;
    signedCount: number;
    liveCount: number;
  };
}

interface Props {
  initialApprovals: ApprovalQueueRecord[];
  initialCampaigns: CampaignSummary[];
  initialVoices: VoiceRecord[];
  initialFollowUps: FollowUpAlert[];
  initialLeads: LeadRecord[];
  initialLlmUsage: LlmUsageSnapshot;
  storageMode: "postgres" | "local_file";
  agentStorageStatus: "postgres" | "local_fallback";
}

export default function OpsWorkspace({
  initialApprovals,
  initialCampaigns,
  initialVoices,
  initialFollowUps,
  initialLeads,
  initialLlmUsage,
  storageMode,
  agentStorageStatus,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"inbox" | "campaigns" | "auditor" | "followups" | "leads">(
    "inbox"
  );
  const [approvals, setApprovals] = useState<ApprovalQueueRecord[]>(initialApprovals);
  const [llmUsage, setLlmUsage] = useState<LlmUsageSnapshot>(initialLlmUsage);
  const [campaigns, setCampaigns] = useState(initialCampaigns);
  const [voices, setVoices] = useState(initialVoices);
  const [followUps, setFollowUps] = useState(initialFollowUps);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const pendingApprovals = approvals.filter((a) => a.status === "pending");
  const pendingEmails = pendingApprovals.filter((a) => a.itemType === "outbound_email").length;
  const pendingVoices = pendingApprovals.filter((a) => a.itemType === "voice_qa").length;
  const pendingCompanies = pendingApprovals.filter((a) => a.itemType === "company_prospect").length;
  const sentEmails = approvals.filter(
    (a) => a.itemType === "outbound_email" && a.status !== "pending" && a.status !== "rejected"
  );
  const repliedCount = sentEmails.filter((a) =>
    ["replied", "meeting_booked", "pilot_signed"].includes(a.outcomeStage)
  ).length;
  const signedCount = sentEmails.filter((a) => a.outcomeStage === "pilot_signed").length;

  async function refreshVoicesFromServer() {
    try {
      const res = await fetch("/api/voices", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.voices)) setVoices(data.voices);
      }
    } catch {
      // ignore non-fatal refresh error
    }
  }

  // Voice Auditor form
  const [channelUrl, setChannelUrl] = useState("");
  const [targetBuyer, setTargetBuyer] = useState(
    "Controls engineers & plant managers at chemical and industrial automation plants"
  );
  const [contactEmail, setContactEmail] = useState("");
  const [platform, setPlatform] = useState<"youtube" | "newsletter" | "podcast" | "linkedin">(
    "youtube"
  );
  const [auditing, setAuditing] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [latestAuditVoice, setLatestAuditVoice] = useState<VoiceRecord | null>(null);

  // New Campaign form
  const [showNewCampaign, setShowNewCampaign] = useState(false);
  const [brandName, setBrandName] = useState("");
  const [brandUrl, setBrandUrl] = useState("");
  const [industry, setIndustry] = useState("Industrial & Process Automation");
  const [productSummary, setProductSummary] = useState("");
  const [campTargetBuyer, setCampTargetBuyer] = useState("");
  const [pitchStyle, setPitchStyle] = useState(
    "3-minute technical problem walkthrough — zero hype, engineering demo CTA"
  );
  const [ctaGoal, setCtaGoal] = useState("Book 15-min engineering demo or download ROI sheet");
  const [doSayText, setDoSayText] = useState("");
  const [neverSayText, setNeverSayText] = useState("");
  const [budgetDollars, setBudgetDollars] = useState("5000");
  const [creatingCamp, setCreatingCamp] = useState(false);

  async function logFollowUpDone(alert: FollowUpAlert) {
    const res = await fetch(`/api/deals/${alert.magicToken}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "log_followup",
        note: `Sent follow-up nudge for ${alert.stage.replace("_", " ")} stage.`,
        nextFollowUpDays: 3,
      }),
    });
    if (res.ok) {
      setFollowUps((prev) => prev.filter((f) => f.dealId !== alert.dealId));
    }
  }

  async function runAudit(e: React.FormEvent) {
    e.preventDefault();
    setAuditError(null);
    setAuditing(true);
    try {
      const res = await fetch("/api/voices/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channelUrl,
          targetBuyer,
          contactEmail: contactEmail || undefined,
          platform,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuditError(data.error || "Audit failed.");
        return;
      }
      setLatestAuditVoice(data.voice);
      setVoices((prev) => [data.voice, ...prev.filter((v) => v.id !== data.voice.id)]);
      setChannelUrl("");
      setContactEmail("");
    } finally {
      setAuditing(false);
    }
  }

  async function createCampaign(e: React.FormEvent) {
    e.preventDefault();
    setCreatingCamp(true);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandName,
          brandUrl,
          industry,
          productSummary,
          targetBuyer: campTargetBuyer,
          pitchStyle,
          ctaGoal,
          doSay: doSayText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          neverSay: neverSayText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          budgetCents: Math.max(50000, Math.round(Number(budgetDollars || 5000) * 100)),
        }),
      });
      const data = await res.json();
      if (res.ok && data.campaign) {
        setCampaigns((prev) => [
          {
            ...data.campaign,
            dealsCount: 0,
            roi: {
              committedSpendCents: 0,
              totalViews: 0,
              totalVerifiedClicks: 0,
              totalDemosBooked: 0,
              signedCount: 0,
              liveCount: 0,
            },
          },
          ...prev,
        ]);
        setShowNewCampaign(false);
        router.push(`/ops/campaigns/${data.campaign.id}`);
      }
    } finally {
      setCreatingCamp(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      <OperatorSubNav
        active="inbox"
        pendingCount={pendingApprovals.length}
        llmUsage={llmUsage}
        agentStorageStatus={agentStorageStatus}
      />

      {/* Header */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: "16px",
        }}
      >
        <div>
          <span className="kicker">Agent-First Operator Cockpit</span>
          <h1 style={{ fontSize: "34px", marginTop: "4px" }}>Decision Inbox &amp; Deal Operations</h1>
          <p style={{ margin: "4px 0 0", color: "var(--ink-secondary)", fontSize: "14.5px" }}>
            Run vertical discovery sprints, review agent-prepared emails &amp; YouTube voices, and
            spin up live Brand campaigns the moment a buyer says yes.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <span className={`badge ${storageMode === "postgres" ? "badge-verified" : ""}`}>
            DB: {storageMode === "postgres" ? "PostgreSQL" : "Local Store"}
          </span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setTab("campaigns");
              setShowNewCampaign(true);
            }}
          >
            <Plus size={14} /> New Campaign
          </button>
        </div>
      </div>

      {/* Top KPI Strip */}
      <div className="grid-4">
        <div className="metric-cell" style={{ padding: "14px 16px" }}>
          <div className="kicker-muted">Pending Decisions</div>
          <div className="metric-value" style={{ fontSize: "26px" }}>
            {pendingApprovals.length}
          </div>
          <div className="metric-sub">
            {pendingEmails} emails · {pendingVoices} voices · {pendingCompanies} companies
          </div>
        </div>

        <div className="metric-cell" style={{ padding: "14px 16px" }}>
          <div className="kicker-muted">Vetted YouTube Pool</div>
          <div className="metric-value" style={{ fontSize: "26px", color: "var(--accent-forest)" }}>
            {voices.length}
          </div>
          <div className="metric-sub">Ready to attach to Brand pitches</div>
        </div>

        <div className="metric-cell" style={{ padding: "14px 16px" }}>
          <div className="kicker-muted">Sent Brand Pitches</div>
          <div className="metric-value" style={{ fontSize: "26px" }}>
            {sentEmails.length}
          </div>
          <div className="metric-sub">
            {repliedCount} replied · {signedCount} pilots signed
          </div>
        </div>

        <div className="metric-cell" style={{ padding: "14px 16px" }}>
          <div className="kicker-muted">Active Campaigns</div>
          <div className="metric-value" style={{ fontSize: "26px" }}>
            {campaigns.length}
          </div>
          <div className="metric-sub">
            {followUps.length} deal follow-ups · {initialLeads.length} inbound leads
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tab-bar">
        <button
          type="button"
          className={`tab-btn ${tab === "inbox" ? "tab-btn-active" : ""}`}
          onClick={() => setTab("inbox")}
        >
          Decision Inbox ({pendingApprovals.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === "campaigns" ? "tab-btn-active" : ""}`}
          onClick={() => setTab("campaigns")}
        >
          Campaigns ({campaigns.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === "auditor" ? "tab-btn-active" : ""}`}
          onClick={() => setTab("auditor")}
        >
          Vetted Voices &amp; Auditor ({voices.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === "followups" ? "tab-btn-active" : ""}`}
          onClick={() => setTab("followups")}
        >
          Follow-Up Radar ({followUps.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === "leads" ? "tab-btn-active" : ""}`}
          onClick={() => setTab("leads")}
        >
          Inbound Requests ({initialLeads.length})
        </button>
      </div>

      {/* TAB 0: AGENT-FIRST HITL DECISION INBOX */}
      {tab === "inbox" && (
        <DecisionInbox
          approvals={approvals}
          onApprovalsChange={setApprovals}
          onLlmUsageUpdate={setLlmUsage}
          onVoiceApproved={refreshVoicesFromServer}
          llmUsage={llmUsage}
        />
      )}

      {/* TAB 1: FOLLOW-UP RADAR */}
      {tab === "followups" && (
        <section style={{ display: "grid", gap: "16px" }}>
          {followUps.length === 0 ? (
            <div className="sheet" style={{ padding: "32px", textAlign: "center" }}>
              <CheckCircle2 size={24} color="#14532D" />
              <h2 style={{ fontSize: "22px", marginTop: "8px" }}>All follow-ups clear</h2>
              <p style={{ color: "var(--ink-secondary)", fontSize: "14px" }}>
                Zero overdue contracts, unanswered pitches, or pending 48-hour factual reviews.
              </p>
            </div>
          ) : (
            followUps.map((alert) => (
              <div key={alert.dealId} className="sheet" style={{ padding: "22px 24px" }}>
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
                      <span
                        className={`badge ${
                          alert.urgency === "overdue" ? "badge-warn" : ""
                        }`}
                      >
                        <AlertCircle size={12} />
                        {alert.urgency === "overdue" ? "Action Needed" : "Due Soon"} ·{" "}
                        {alert.daysSinceTouch}d since touch
                      </span>
                      <span className="badge">{alert.stage.replace("_", " ")}</span>
                      <span style={{ fontSize: "12.5px", color: "var(--ink-muted)" }}>
                        {alert.brandName}
                      </span>
                    </div>
                    <h2 style={{ fontSize: "22px", marginTop: "8px" }}>{alert.voiceName}</h2>
                    <p style={{ margin: "4px 0 0", fontSize: "14px", color: "var(--ink-secondary)" }}>
                      {alert.reason}
                    </p>
                  </div>

                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <Link
                      href={`/ops/campaigns/${alert.campaignId}`}
                      className="btn btn-secondary btn-sm"
                    >
                      Open Campaign
                    </Link>
                    <Link href={`/d/${alert.magicToken}`} className="btn btn-ghost btn-sm">
                      Deal Room →
                    </Link>
                  </div>
                </div>

                <div
                  className="sheet-subtle"
                  style={{
                    marginTop: "14px",
                    padding: "14px",
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                  }}
                >
                  <div style={{ flex: "1 1 420px", fontSize: "13.5px" }}>
                    <span className="kicker-muted">Suggested 2-Line Follow-Up</span>
                    <p style={{ margin: "4px 0 0" }}>{alert.suggestedFollowUp}</p>
                  </div>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        navigator.clipboard.writeText(alert.suggestedFollowUp);
                        setCopiedId(alert.dealId);
                        setTimeout(() => setCopiedId(null), 1800);
                      }}
                    >
                      <Copy size={13} /> {copiedId === alert.dealId ? "Copied" : "Copy Draft"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => logFollowUpDone(alert)}
                    >
                      <CheckCircle2 size={13} /> Mark Sent (+3d)
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* TAB 2: CAMPAIGNS */}
      {tab === "campaigns" && (
        <section style={{ display: "grid", gap: "20px" }}>
          {showNewCampaign && (
            <form
              onSubmit={createCampaign}
              className="sheet"
              style={{ padding: "24px", display: "grid", gap: "14px" }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h2 style={{ fontSize: "24px" }}>Set Up New B2B Campaign</h2>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setShowNewCampaign(false)}
                >
                  Cancel
                </button>
              </div>

              <div className="grid-3">
                <div>
                  <label className="field-label">Brand / Product Name</label>
                  <input
                    className="input"
                    required
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    placeholder="e.g., FieldSense Ag Robotics"
                  />
                </div>
                <div>
                  <label className="field-label">Website URL</label>
                  <input
                    className="input"
                    required
                    value={brandUrl}
                    onChange={(e) => setBrandUrl(e.target.value)}
                    placeholder="https://fieldsense.ag"
                  />
                </div>
                <div>
                  <label className="field-label">Industry &amp; Budget ($)</label>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <input
                      className="input"
                      required
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                    />
                    <input
                      className="input font-mono"
                      style={{ width: "110px" }}
                      type="number"
                      value={budgetDollars}
                      onChange={(e) => setBudgetDollars(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="grid-2">
                <div>
                  <label className="field-label">Product Technical Summary</label>
                  <textarea
                    className="textarea"
                    required
                    value={productSummary}
                    onChange={(e) => setProductSummary(e.target.value)}
                    placeholder="What it actually does, how it deploys, and what operational bottleneck it removes."
                  />
                </div>
                <div>
                  <label className="field-label">Target Buyer Persona</label>
                  <textarea
                    className="textarea"
                    required
                    value={campTargetBuyer}
                    onChange={(e) => setCampTargetBuyer(e.target.value)}
                    placeholder="e.g., Chemical plant controls engineers, reliability directors, commercial ag fleet leads."
                  />
                </div>
              </div>

              <div className="grid-2">
                <div>
                  <label className="field-label">Specific Pitch Style Required</label>
                  <input
                    className="input"
                    required
                    value={pitchStyle}
                    onChange={(e) => setPitchStyle(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label">Primary Conversion CTA</label>
                  <input
                    className="input"
                    required
                    value={ctaGoal}
                    onChange={(e) => setCtaGoal(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid-2">
                <div>
                  <label className="field-label">Do Say (one technical truth per line)</label>
                  <textarea
                    className="textarea"
                    value={doSayText}
                    onChange={(e) => setDoSayText(e.target.value)}
                    placeholder={"Read-only OPC-UA pilot in 14 days\nZero changes to safety PLC loops"}
                  />
                </div>
                <div>
                  <label className="field-label">
                    Never Say (compliance / credibility guardrails, one per line)
                  </label>
                  <textarea
                    className="textarea"
                    value={neverSayText}
                    onChange={(e) => setNeverSayText(e.target.value)}
                    placeholder={"Never claim SIL-3 safety system replacement\nNever guarantee fixed downtime %"}
                  />
                </div>
              </div>

              <div>
                <button type="submit" className="btn btn-primary" disabled={creatingCamp}>
                  {creatingCamp ? "Creating..." : "Create Campaign & Open Workspace"}
                </button>
              </div>
            </form>
          )}

          <div style={{ display: "grid", gap: "16px" }}>
            {campaigns.map((c) => (
              <div key={c.id} className="sheet" style={{ padding: "24px" }}>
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
                    <span className="kicker">{c.industry}</span>
                    <h2 style={{ fontSize: "26px", marginTop: "4px" }}>{c.brandName}</h2>
                    <p style={{ margin: "6px 0 0", fontSize: "13.5px", color: "var(--ink-secondary)", maxWidth: "720px" }}>
                      <strong>Target Buyer:</strong> {c.targetBuyer}
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <Link href={`/c/${c.clientToken}`} className="btn btn-secondary btn-sm">
                      Client Portal
                    </Link>
                    <Link href={`/ops/campaigns/${c.id}`} className="btn btn-primary btn-sm">
                      Manage Campaign <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>

                <div className="grid-4" style={{ marginTop: "18px" }}>
                  <div className="metric-cell" style={{ padding: "12px 14px" }}>
                    <div className="kicker-muted">Active Deals</div>
                    <div className="metric-value" style={{ fontSize: "22px" }}>
                      {c.dealsCount}
                    </div>
                    <div className="metric-sub">
                      {c.roi.signedCount} signed · {c.roi.liveCount} live
                    </div>
                  </div>
                  <div className="metric-cell" style={{ padding: "12px 14px" }}>
                    <div className="kicker-muted">Committed Spend</div>
                    <div className="metric-value" style={{ fontSize: "22px" }}>
                      {formatCurrency(c.roi.committedSpendCents)}
                    </div>
                    <div className="metric-sub">of {formatCurrency(c.budgetCents)} budget</div>
                  </div>
                  <div className="metric-cell" style={{ padding: "12px 14px" }}>
                    <div className="kicker-muted">Video Views</div>
                    <div className="metric-value" style={{ fontSize: "22px" }}>
                      {formatNumber(c.roi.totalViews)}
                    </div>
                    <div className="metric-sub">{c.roi.totalVerifiedClicks} verified clicks</div>
                  </div>
                  <div className="metric-cell" style={{ padding: "12px 14px" }}>
                    <div className="kicker-muted">Demos Booked</div>
                    <div className="metric-value" style={{ fontSize: "22px" }}>
                      {c.roi.totalDemosBooked}
                    </div>
                    <div className="metric-sub">Attributed pipeline</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 3: VOICE IDENTITY & BUYER-DENSITY AUDITOR */}
      {tab === "auditor" && (
        <section style={{ display: "grid", gap: "20px" }}>
          <form onSubmit={runAudit} className="sheet" style={{ padding: "24px", display: "grid", gap: "14px" }}>
            <div>
              <span className="kicker">Identity &amp; Audience Verification Layer</span>
              <h2 style={{ fontSize: "24px", marginTop: "4px" }}>
                Audit a YouTube Channel or Industry Voice
              </h2>
              <p style={{ margin: "4px 0 0", fontSize: "13.5px", color: "var(--ink-secondary)" }}>
                Pulls live channel metrics, recent videos, viewer comments (YouTube Data API v3),
                and transcripts (Supadata) to score buyer density and filter out AI slop.
              </p>
            </div>

            <div className="grid-3">
              <div>
                <label className="field-label">Channel / Publication URL or @handle</label>
                <input
                  className="input"
                  required
                  value={channelUrl}
                  onChange={(e) => setChannelUrl(e.target.value)}
                  placeholder="https://youtube.com/@RealPars"
                />
              </div>
              <div>
                <label className="field-label">Platform</label>
                <select
                  className="select"
                  value={platform}
                  onChange={(e) =>
                    setPlatform(e.target.value as "youtube" | "newsletter" | "podcast" | "linkedin")
                  }
                >
                  <option value="youtube">YouTube</option>
                  <option value="newsletter">Trade Newsletter / Substack</option>
                  <option value="podcast">Industry Podcast</option>
                  <option value="linkedin">LinkedIn Practitioner</option>
                </select>
              </div>
              <div>
                <label className="field-label">Known Contact Email (Optional)</label>
                <input
                  className="input"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="creator@domain.com"
                />
              </div>
            </div>

            <div>
              <label className="field-label">Target B2B Buyer to Score Comments Against</label>
              <input
                className="input"
                required
                value={targetBuyer}
                onChange={(e) => setTargetBuyer(e.target.value)}
              />
            </div>

            {auditError && <div className="callout callout-error">{auditError}</div>}

            <div>
              <button type="submit" className="btn btn-primary" disabled={auditing}>
                {auditing ? (
                  <>
                    <Loader2 size={15} /> Auditing Channel, Comments &amp; Transcripts...
                  </>
                ) : (
                  <>
                    <SearchCheck size={15} /> Run Verification Audit
                  </>
                )}
              </button>
            </div>
          </form>

          {latestAuditVoice && (
            <div className="callout callout-success">
              Added <strong>{latestAuditVoice.name}</strong> ({latestAuditVoice.buyerDensityScore}
              /100 Buyer Density, {latestAuditVoice.authenticityScore}/100 Authenticity) to your
              vetted Voice Directory below.
            </div>
          )}

          {/* Voice Directory */}
          <div style={{ display: "grid", gap: "16px" }}>
            {voices.map((v) => (
              <article key={v.id} className="sheet" style={{ padding: "22px 24px" }}>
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
                      <h3 style={{ fontSize: "22px" }}>{v.name}</h3>
                      <span className="font-mono" style={{ fontSize: "12px", color: "var(--ink-muted)" }}>
                        {v.handle} · {formatNumber(v.subscriberCount)} subs · avg{" "}
                        {formatNumber(v.avgViews)} views
                      </span>
                      <span className="badge badge-verified">
                        <ShieldCheck size={12} /> {v.verificationStatus.replace("_", " ")}
                      </span>
                      {v.representMeEnabled && (
                        <span className="badge badge-verified">Represent Me Active</span>
                      )}
                    </div>
                    <p style={{ margin: "6px 0 0", fontSize: "13.5px", color: "var(--ink-secondary)" }}>
                      {v.auditMetrics?.buyerSummary || v.niche}
                    </p>
                  </div>

                  <div style={{ display: "flex", gap: "14px", textAlign: "right" }}>
                    <div>
                      <div className="kicker-muted">Buyer Density</div>
                      <div className="font-serif" style={{ fontSize: "26px", color: "var(--accent-forest)" }}>
                        {v.buyerDensityScore}
                        <span style={{ fontSize: "14px", color: "var(--ink-muted)" }}>/100</span>
                      </div>
                    </div>
                    <div>
                      <div className="kicker-muted">Authenticity</div>
                      <div className="font-serif" style={{ fontSize: "26px" }}>
                        {v.authenticityScore}
                        <span style={{ fontSize: "14px", color: "var(--ink-muted)" }}>/100</span>
                      </div>
                    </div>
                  </div>
                </div>

                {v.auditMetrics?.sampleComments && v.auditMetrics.sampleComments.length > 0 && (
                  <div
                    className="sheet-subtle"
                    style={{ marginTop: "14px", padding: "12px 14px", display: "grid", gap: "8px" }}
                  >
                    <span className="kicker-muted">
                      Verbatim Comment Evidence ({v.auditMetrics.commentsAnalyzed} analyzed ·{" "}
                      {v.auditMetrics.transcriptsAnalyzed} transcripts)
                    </span>
                    {v.auditMetrics.sampleComments.slice(0, 2).map((c) => (
                      <div key={c.text} style={{ fontSize: "13px" }}>
                        “{c.text}”{" "}
                        <span className="font-mono" style={{ fontSize: "11px", color: "var(--accent-forest)" }}>
                          — {c.author} · {c.signal}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div
                  style={{
                    marginTop: "12px",
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    fontSize: "12.5px",
                    color: "var(--ink-muted)",
                    gap: "10px",
                  }}
                >
                  <span>
                    Identity Proof: <strong style={{ color: "var(--ink-secondary)" }}>{v.ownershipProof || "Pending"}</strong>
                  </span>
                  <span>
                    Reliability: {v.completedDealsCount} completed deals · {v.onTimeRatePct}% on-time
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* TAB 4: INBOUND LEADS */}
      {tab === "leads" && (
        <section className="sheet" style={{ padding: "24px" }}>
          <h2 style={{ fontSize: "24px", marginBottom: "14px" }}>
            Inbound Brand Shortlist &amp; “Represent Me” Requests
          </h2>
          {initialLeads.length === 0 ? (
            <p style={{ color: "var(--ink-secondary)", fontSize: "14px" }}>
              No inbound requests yet. Submissions from the homepage Brand and “Represent Me” forms
              appear here automatically.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="editorial-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Contact</th>
                    <th>URL</th>
                    <th>Budget / Floor</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {initialLeads.map((l) => (
                    <tr key={l.id}>
                      <td>
                        <span className={`badge ${l.type === "brand" ? "badge-verified" : ""}`}>
                          {l.type === "brand" ? "B2B Brand" : "Represent Me"}
                        </span>
                      </td>
                      <td>
                        <strong>{l.name}</strong>
                        <div style={{ fontSize: "12px", color: "var(--ink-muted)" }}>{l.email}</div>
                      </td>
                      <td className="font-mono" style={{ fontSize: "12px" }}>
                        {l.url}
                      </td>
                      <td>{l.budgetOrRate || "—"}</td>
                      <td style={{ maxWidth: "300px" }}>{l.notes || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
