"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
  Play,
  Rocket,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  Video,
} from "lucide-react";
import type {
  AgentName,
  ApprovalItemType,
  ApprovalQueueRecord,
  OutcomeStage,
} from "@/db/schema";
import { formatNumber } from "@/lib/format";
import type { LlmUsageStats } from "@/lib/llm";

export type LlmUsageSnapshot = LlmUsageStats;

interface Props {
  approvals: ApprovalQueueRecord[];
  onApprovalsChange: (updater: (prev: ApprovalQueueRecord[]) => ApprovalQueueRecord[]) => void;
  onLlmUsageUpdate: (usage: LlmUsageSnapshot) => void;
  onVoiceApproved: () => Promise<void> | void;
  llmUsage: LlmUsageSnapshot;
}

const PRESET_VERTICALS = [
  { id: "Industrial Automation", label: "Industrial Automation (B2B)" },
  { id: "AI & DevTools", label: "AI & DevTools (B2B)" },
  { id: "Hardwood Flooring", label: "Hardwood Flooring (Trades)" },
  { id: "Early Child Speech Therapy", label: "Early Child Speech Therapy (Services)" },
  { id: "__custom__", label: "Custom Vertical..." },
];

const REJECT_PRESETS: Record<ApprovalItemType, string[]> = {
  outbound_email: [
    "No valid contact email",
    "Pitch angle too generic",
    "Wrong target company",
    "Already contacted recently",
  ],
  voice_qa: [
    "Hobbyist fans, not real buyers",
    "Inconsistent views / dead channel",
    "Off-niche content",
    "Low trust / AI slop",
  ],
  company_prospect: [
    "Website offline / out of business",
    "Wrong buyer persona",
    "Too small / unlikely to sponsor",
    "Agency or competitor",
  ],
  deal_exception: ["Already handled offline", "Not urgent right now"],
};

function getItemTypeMeta(type: ApprovalItemType) {
  switch (type) {
    case "outbound_email":
      return { label: "Brand Email", icon: <Mail size={13} /> };
    case "voice_qa":
      return { label: "YouTube Voice QA", icon: <Video size={13} /> };
    case "company_prospect":
      return { label: "Company Prospect", icon: <Building2 size={13} /> };
    case "deal_exception":
      return { label: "Deal Watchdog", icon: <ShieldAlert size={13} /> };
  }
}

export default function DecisionInbox({
  approvals,
  onApprovalsChange,
  onLlmUsageUpdate,
  onVoiceApproved,
  llmUsage,
}: Props) {
  const router = useRouter();

  // Vertical Sprint Launcher state
  const [selectedPreset, setSelectedPreset] = useState("Industrial Automation");
  const [customVertical, setCustomVertical] = useState("");
  const [modelTier, setModelTier] = useState<"deterministic" | "fast_open" | "reasoning">(
    "deterministic"
  );
  const [experimentId, setExperimentId] = useState("");
  const [runningAgent, setRunningAgent] = useState<AgentName | null>(null);
  const [runFeedback, setRunFeedback] = useState<{
    kind: "success" | "warn" | "error";
    message: string;
  } | null>(null);

  // Queue filter state
  const [queueView, setQueueView] = useState<"pending" | "resolved">("pending");
  const [typeFilter, setTypeFilter] = useState<ApprovalItemType | "all">("all");

  // Per-card local edit state & action state
  const [draftEdits, setDraftEdits] = useState<Record<string, Record<string, string>>>({});
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [cardNotice, setCardNotice] = useState<Record<string, string>>({});

  const activeVertical =
    selectedPreset === "__custom__"
      ? customVertical.trim() || "Industrial Automation"
      : selectedPreset;

  const pendingItems = useMemo(
    () => approvals.filter((a) => a.status === "pending"),
    [approvals]
  );
  const resolvedItems = useMemo(
    () => approvals.filter((a) => a.status !== "pending"),
    [approvals]
  );

  const visibleItems = useMemo(() => {
    const base = queueView === "pending" ? pendingItems : resolvedItems;
    if (typeFilter === "all") return base;
    return base.filter((a) => a.itemType === typeFilter);
  }, [queueView, pendingItems, resolvedItems, typeFilter]);

  const countsByType = useMemo(() => {
    const base = queueView === "pending" ? pendingItems : resolvedItems;
    return {
      all: base.length,
      outbound_email: base.filter((a) => a.itemType === "outbound_email").length,
      voice_qa: base.filter((a) => a.itemType === "voice_qa").length,
      company_prospect: base.filter((a) => a.itemType === "company_prospect").length,
      deal_exception: base.filter((a) => a.itemType === "deal_exception").length,
    };
  }, [queueView, pendingItems, resolvedItems]);

  async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
    const raw = await res.text();
    if (!raw) return {};
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return {};
    }
  }

  async function launchAgent(agentName: AgentName) {
    setRunningAgent(agentName);
    setRunFeedback(null);
    try {
      const res = await fetch("/api/ops/agents/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentName,
          vertical: activeVertical,
          modelTier,
          experimentId: experimentId.trim() || undefined,
        }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        setRunFeedback({
          kind: "error",
          message:
            typeof data.error === "string"
              ? data.error
              : `Agent run failed (HTTP ${res.status}).`,
        });
        return;
      }
      if (data.llmUsage) {
        onLlmUsageUpdate(data.llmUsage as LlmUsageSnapshot);
      }
      const newItems = Array.isArray(data.enqueued) ? (data.enqueued as ApprovalQueueRecord[]) : [];
      if (newItems.length > 0) {
        onApprovalsChange((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          return [...newItems.filter((n) => !existingIds.has(n.id)), ...prev];
        });
        setQueueView("pending");
      }
      const runInfo = data.run as { status?: string; summary?: string } | undefined;
      setRunFeedback({
        kind: runInfo?.status === "paused_circuit_breaker" ? "warn" : "success",
        message:
          runInfo?.summary ||
          `Completed ${agentName}: queued ${newItems.length} items for review.`,
      });
    } catch {
      setRunFeedback({ kind: "error", message: "Network error while running agent." });
    } finally {
      setRunningAgent(null);
    }
  }

  function getField(item: ApprovalQueueRecord, field: string): string {
    if (draftEdits[item.id] && field in draftEdits[item.id]) {
      return draftEdits[item.id][field];
    }
    const payload = (item.resolvedPayloadJson || item.proposedPayloadJson || {}) as Record<
      string,
      unknown
    >;
    return String(payload[field] ?? "");
  }

  function setField(itemId: string, field: string, value: string) {
    setDraftEdits((prev) => ({
      ...prev,
      [itemId]: {
        ...(prev[itemId] || {}),
        [field]: value,
      },
    }));
  }

  function isItemEdited(item: ApprovalQueueRecord, fields: string[]): boolean {
    const edits = draftEdits[item.id];
    if (!edits) return false;
    const base = (item.proposedPayloadJson || {}) as Record<string, unknown>;
    return fields.some((f) => f in edits && edits[f] !== String(base[f] ?? ""));
  }

  async function resolveItem(
    item: ApprovalQueueRecord,
    decision: "approved" | "edited_approved" | "rejected",
    editedFields?: string[]
  ) {
    setBusyId(item.id);
    setCardNotice((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    try {
      let editedPayload: Record<string, unknown> | undefined;
      if (decision === "edited_approved" && editedFields) {
        editedPayload = {};
        for (const f of editedFields) {
          editedPayload[f] = getField(item, f);
        }
      }

      const res = await fetch(`/api/ops/approvals/${item.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "resolve",
          decision,
          editedPayload,
          rejectionReason: decision === "rejected" ? rejectReason.trim() || "Rejected by operator" : undefined,
        }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        setCardNotice((prev) => ({
          ...prev,
          [item.id]:
            typeof data.error === "string"
              ? data.error
              : `Could not save decision (HTTP ${res.status}).`,
        }));
        return;
      }

      if (data.approval) {
        onApprovalsChange((prev) =>
          prev.map((a) => (a.id === item.id ? (data.approval as ApprovalQueueRecord) : a))
        );
      }
      if (item.itemType === "voice_qa" && decision !== "rejected") {
        await onVoiceApproved();
      }
      if (typeof data.executionNote === "string" && data.executionNote) {
        setRunFeedback({ kind: "success", message: data.executionNote });
      }
      setRejectingId(null);
      setRejectReason("");
    } catch {
      setCardNotice((prev) => ({
        ...prev,
        [item.id]: "Network error while saving decision.",
      }));
    } finally {
      setBusyId(null);
    }
  }

  async function recordOutcome(
    item: ApprovalQueueRecord,
    outcomeStage: OutcomeStage,
    createCampaignOnYes = false
  ) {
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/ops/approvals/${item.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "outcome",
          outcomeStage,
          createCampaignOnYes,
        }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        setCardNotice((prev) => ({
          ...prev,
          [item.id]:
            typeof data.error === "string"
              ? data.error
              : `Failed to update outcome (HTTP ${res.status}).`,
        }));
        return;
      }
      if (data.approval) {
        onApprovalsChange((prev) =>
          prev.map((a) => (a.id === item.id ? (data.approval as ApprovalQueueRecord) : a))
        );
      }
      if (typeof data.createdCampaignId === "string" && data.createdCampaignId) {
        router.push(`/ops/campaigns/${data.createdCampaignId}`);
      } else {
        setRunFeedback({
          kind: "success",
          message: `Updated ${item.title} outcome to "${outcomeStage.replace("_", " ")}".`,
        });
      }
    } catch {
      setCardNotice((prev) => ({
        ...prev,
        [item.id]: "Network error while updating outcome.",
      }));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      {/* QUICK VERTICAL SPRINT LAUNCHER */}
      <section
        className="sheet"
        style={{
          padding: "20px 22px",
          borderTop: "3px solid var(--accent-forest)",
          display: "grid",
          gap: "16px",
        }}
      >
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
            <span className="kicker">Vertical Sprint Launcher · Demand-First Loop</span>
            <h2 style={{ fontSize: "23px", marginTop: "4px" }}>
              Scan Companies → Find YouTube Voices → Draft Brand Outreach
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: "13.5px", color: "var(--ink-secondary)" }}>
              Agents do the scouting, Shorts stripping, contact lookup, and drafting into the queue
              below. <strong>Zero emails auto-send</strong> — every send and voice QA happens with
              one click here.
            </p>
          </div>
          <Link href="/ops/agents" className="btn btn-secondary btn-sm">
            Experiments &amp; Guardrails →
          </Link>
        </div>

        {/* Controls row */}
        <div className="grid-3" style={{ gap: "12px" }}>
          <div>
            <label className="field-label">Target Vertical (Macro Experiment)</label>
            <select
              className="select"
              value={selectedPreset}
              onChange={(e) => setSelectedPreset(e.target.value)}
            >
              {PRESET_VERTICALS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
            {selectedPreset === "__custom__" && (
              <input
                className="input"
                style={{ marginTop: "8px" }}
                placeholder="e.g., CNC Machining, Commercial Roofing, Vet Clinics"
                value={customVertical}
                onChange={(e) => setCustomVertical(e.target.value)}
              />
            )}
          </div>

          <div>
            <label className="field-label">
              Model Tier (Micro Cost / Quality){" "}
              <span className="font-mono" style={{ fontWeight: 400, color: "var(--ink-muted)" }}>
                · {llmUsage.callsToday}/{llmUsage.dailyCap} today
              </span>
            </label>
            <select
              className="select"
              value={modelTier}
              onChange={(e) =>
                setModelTier(e.target.value as "deterministic" | "fast_open" | "reasoning")
              }
            >
              <option value="deterministic">Deterministic ($0.00 · Zero LLM tokens)</option>
              <option value="fast_open">
                Fast Open-Source ({llmUsage.fastModel || "cheap LLM"})
              </option>
              <option value="reasoning">
                Reasoning ({llmUsage.reasoningModel || "frontier LLM"})
              </option>
            </select>
          </div>

          <div>
            <label className="field-label">Experiment Tag (Optional)</label>
            <input
              className="input font-mono"
              style={{ fontSize: "13px" }}
              placeholder="Auto: exp_<vertical>_sprint1"
              value={experimentId}
              onChange={(e) => setExperimentId(e.target.value)}
            />
          </div>
        </div>

        {/* 4 Action Buttons */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "10px",
            paddingTop: "4px",
            borderTop: "1px solid var(--border-hairline)",
          }}
        >
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={runningAgent !== null}
            onClick={() => launchAgent("select_daily_companies")}
          >
            {runningAgent === "select_daily_companies" ? (
              <Loader2 size={14} />
            ) : (
              <Building2 size={14} />
            )}
            1. Scan Companies ($0)
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={runningAgent !== null}
            onClick={() => launchAgent("discover_youtube_voices")}
          >
            {runningAgent === "discover_youtube_voices" ? (
              <Loader2 size={14} />
            ) : (
              <Video size={14} />
            )}
            2. Find YouTube Voices
          </button>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={runningAgent !== null}
            onClick={() => launchAgent("draft_brand_outreach")}
          >
            {runningAgent === "draft_brand_outreach" ? (
              <Loader2 size={14} />
            ) : (
              <Sparkles size={14} />
            )}
            3. Draft Brand Outreach
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={runningAgent !== null}
            onClick={() => launchAgent("run_deal_watchdog")}
            style={{ marginLeft: "auto" }}
          >
            {runningAgent === "run_deal_watchdog" ? (
              <Loader2 size={14} />
            ) : (
              <Play size={14} />
            )}
            4. Run Deal Watchdog ($0)
          </button>
        </div>

        {runFeedback && (
          <div
            className={`callout ${
              runFeedback.kind === "error"
                ? "callout-error"
                : runFeedback.kind === "warn"
                  ? "callout-warn"
                  : "callout-success"
            }`}
          >
            {runFeedback.message}
          </div>
        )}
      </section>

      {/* FILTER BAR */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
          {(
            [
              ["all", "All"],
              ["outbound_email", "Brand Emails"],
              ["voice_qa", "YouTube Voices"],
              ["company_prospect", "Companies"],
              ["deal_exception", "Deal Exceptions"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`tab-btn ${typeFilter === key ? "tab-btn-active" : ""}`}
              style={{ padding: "6px 12px", fontSize: "13px" }}
              onClick={() => setTypeFilter(key)}
            >
              {label} ({countsByType[key]})
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: "6px" }}>
          <button
            type="button"
            className={`btn btn-sm ${queueView === "pending" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setQueueView("pending")}
          >
            Pending ({pendingItems.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${queueView === "resolved" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setQueueView("resolved")}
          >
            Resolved &amp; Outcomes ({resolvedItems.length})
          </button>
        </div>
      </div>

      {/* APPROVAL CARDS */}
      {visibleItems.length === 0 ? (
        <div className="sheet" style={{ padding: "36px 24px", textAlign: "center" }}>
          <CheckCircle2 size={26} color="#14532D" />
          <h3 style={{ fontSize: "22px", marginTop: "10px" }}>
            {queueView === "pending" ? "Decision Inbox is clear" : "No resolved items yet"}
          </h3>
          <p
            style={{
              color: "var(--ink-secondary)",
              fontSize: "14px",
              maxWidth: "520px",
              margin: "6px auto 0",
            }}
          >
            {queueView === "pending"
              ? "Pick a vertical above and click “1. Scan Companies”, “2. Find YouTube Voices”, or “3. Draft Brand Outreach” to populate your next batch."
              : "Approved emails, vetted YouTube channels, and rejected training items will appear here with outcome tracking."}
          </p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: "16px" }}>
          {visibleItems.map((item) => {
            const meta = getItemTypeMeta(item.itemType);
            const ev = (item.evidenceJson || {}) as Record<string, unknown>;
            const feat = (item.featureSnapshotJson || {}) as Record<string, unknown>;
            const isPending = item.status === "pending";
            const isBusy = busyId === item.id;
            const isExploreSlice =
              ev.selectionBand === "explore" || feat.selectionBand === "explore";

            return (
              <article
                key={item.id}
                className="sheet"
                style={{ padding: "20px 22px", display: "grid", gap: "14px" }}
              >
                {/* Card Header */}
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
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px" }}>
                      <span className="badge badge-verified">
                        {meta.icon}
                        {meta.label}
                      </span>
                      <span className="badge">{item.vertical}</span>
                      <span className="badge font-mono">{item.policyVersion}</span>
                      <span className="badge font-mono">{item.modelTier}</span>
                      {isExploreSlice && (
                        <span className="badge badge-warn">15% Explore Slice</span>
                      )}
                      {!isPending && (
                        <span
                          className={`badge ${
                            item.status === "rejected" ? "badge-danger" : "badge-verified"
                          }`}
                        >
                          {item.status.replace("_", " ")}
                        </span>
                      )}
                    </div>
                    <h3 style={{ fontSize: "22px", marginTop: "8px" }}>{item.title}</h3>
                    <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--ink-muted)" }}>
                      {item.subtitle}
                    </p>
                  </div>

                  <div style={{ textAlign: "right" }}>
                    <div className="kicker-muted">Score</div>
                    <div
                      className="font-serif"
                      style={{ fontSize: "28px", lineHeight: 1.05, color: "var(--accent-forest)" }}
                    >
                      {item.score}
                      <span style={{ fontSize: "13px", color: "var(--ink-muted)" }}>/100</span>
                    </div>
                  </div>
                </div>

                {/* BODY BY ITEM TYPE */}
                {item.itemType === "outbound_email" && (
                  <div style={{ display: "grid", gap: "12px" }}>
                    {/* Evidence voices & verbatim quote */}
                    <div className="sheet-subtle" style={{ padding: "12px 14px", display: "grid", gap: "8px" }}>
                      <span className="kicker-muted">Evidence Attached to This Pitch</span>
                      {Array.isArray(ev.matchedVoices) && ev.matchedVoices.length > 0 ? (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                          {(
                            ev.matchedVoices as Array<{
                              name: string;
                              handle: string;
                              subscribers: number;
                              buyerDensityScore: number;
                            }>
                          ).map((v) => (
                            <span key={`${v.name}-${v.handle}`} className="badge">
                              <Video size={11} />
                              {v.name} ({formatNumber(v.subscribers)} subs · {v.buyerDensityScore}/100)
                            </span>
                          ))}
                        </div>
                      ) : null}
                      {typeof ev.sampleQuote === "string" && ev.sampleQuote && (
                        <div style={{ fontSize: "13px", color: "var(--ink-secondary)" }}>
                          <strong>Verbatim Viewer Proof:</strong> “{ev.sampleQuote}”
                        </div>
                      )}
                    </div>

                    {/* Editable Email Fields */}
                    <div className="grid-2" style={{ gap: "10px" }}>
                      <div>
                        <label className="field-label">Recipient Email</label>
                        <input
                          className="input"
                          type="email"
                          disabled={!isPending}
                          placeholder="founder@company.com (add before sending)"
                          value={getField(item, "to")}
                          onChange={(e) => setField(item.id, "to", e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="field-label">Subject Line</label>
                        <input
                          className="input"
                          disabled={!isPending}
                          value={getField(item, "subject")}
                          onChange={(e) => setField(item.id, "subject", e.target.value)}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="field-label">
                        Email Body{" "}
                        {isPending && isItemEdited(item, ["to", "subject", "body"]) && (
                          <span className="badge badge-warn" style={{ marginLeft: "6px" }}>
                            Edited — diff will be saved for learning
                          </span>
                        )}
                      </label>
                      <textarea
                        className="textarea"
                        style={{ minHeight: "150px", fontSize: "13.5px" }}
                        disabled={!isPending}
                        value={getField(item, "body")}
                        onChange={(e) => setField(item.id, "body", e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {item.itemType === "voice_qa" && (
                  <div style={{ display: "grid", gap: "12px" }}>
                    {ev.dataSource === "preview_no_youtube_key" && (
                      <div className="callout callout-warn" style={{ padding: "10px 12px" }}>
                        <AlertTriangle size={14} style={{ verticalAlign: "middle", marginRight: "6px" }} />
                        Preview candidate — add your free <code className="font-mono">YOUTUBE_API_KEY</code>{" "}
                        in <code className="font-mono">.env</code> to pull live YouTube channels,
                        real Shorts filtering, and Reverse-Sponsor brand leads.
                      </div>
                    )}

                    <div className="grid-4" style={{ gap: "10px" }}>
                      <div className="metric-cell" style={{ padding: "10px 12px" }}>
                        <div className="kicker-muted">Subscribers</div>
                        <div className="metric-value" style={{ fontSize: "20px" }}>
                          {formatNumber(Number(feat.subscriberCount || 0))}
                        </div>
                      </div>
                      <div className="metric-cell" style={{ padding: "10px 12px" }}>
                        <div className="kicker-muted">Median Views</div>
                        <div className="metric-value" style={{ fontSize: "20px" }}>
                          {formatNumber(Number(feat.medianViews || 0))}
                        </div>
                      </div>
                      <div className="metric-cell" style={{ padding: "10px 12px" }}>
                        <div className="kicker-muted">Engagement</div>
                        <div className="metric-value" style={{ fontSize: "20px" }}>
                          {Number(feat.engagementRatePct || 0)}%
                        </div>
                      </div>
                      <div className="metric-cell" style={{ padding: "10px 12px" }}>
                        <div className="kicker-muted">Shorts Stripped</div>
                        <div className="metric-value" style={{ fontSize: "20px" }}>
                          {Number(feat.shortsFilteredOut || 0)}
                        </div>
                      </div>
                    </div>

                    <div className="sheet-subtle" style={{ padding: "12px 14px", display: "grid", gap: "8px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                        <span className="kicker-muted">Channel Evidence &amp; Buyer Comments</span>
                        {typeof ev.channelUrl === "string" && ev.channelUrl && (
                          <a
                            href={ev.channelUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-mono"
                            style={{ fontSize: "12px", color: "var(--accent-forest)", display: "inline-flex", alignItems: "center", gap: "4px" }}
                          >
                            Open YouTube Channel <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                      {typeof ev.summary === "string" && (
                        <p style={{ margin: 0, fontSize: "13.5px", color: "var(--ink-secondary)" }}>
                          {ev.summary}
                        </p>
                      )}
                      {Array.isArray(ev.topBuyerComments) &&
                        (ev.topBuyerComments as Array<{ author?: string; text?: string; signal?: string }>)
                          .slice(0, 3)
                          .map((c, idx) => (
                            <div key={idx} style={{ fontSize: "13px" }}>
                              “{c.text}”{" "}
                              <span className="font-mono" style={{ fontSize: "11px", color: "var(--accent-forest)" }}>
                                — {c.author || "Viewer"} · {c.signal || "Buyer intent"}
                              </span>
                            </div>
                          ))}
                      {Array.isArray(ev.reverseSponsorMatches) &&
                        ev.reverseSponsorMatches.length > 0 && (
                          <div style={{ paddingTop: "6px", borderTop: "1px solid var(--border-hairline)" }}>
                            <span className="kicker">Reverse-Sponsor Matches in Your 48k Atlas:</span>{" "}
                            {(
                              ev.reverseSponsorMatches as Array<{
                                domain: string;
                                companyName: string;
                              }>
                            ).map((m) => (
                              <span key={m.domain} className="badge badge-verified" style={{ marginLeft: "6px" }}>
                                {m.companyName} ({m.domain})
                              </span>
                            ))}
                          </div>
                        )}
                    </div>

                    <div style={{ maxWidth: "420px" }}>
                      <label className="field-label">Creator Contact Email (Optional — save while approving)</label>
                      <input
                        className="input"
                        type="email"
                        disabled={!isPending}
                        placeholder="creator@channel.com"
                        value={getField(item, "contactEmail")}
                        onChange={(e) => setField(item.id, "contactEmail", e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {item.itemType === "company_prospect" && (
                  <div style={{ display: "grid", gap: "10px" }}>
                    <div className="sheet-subtle" style={{ padding: "12px 14px", display: "grid", gap: "8px" }}>
                      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "8px" }}>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                          {typeof ev.liveStatus === "string" && (
                            <span
                              className={`badge ${
                                feat.isLive ? "badge-verified" : "badge-warn"
                              }`}
                            >
                              Site: {ev.liveStatus}
                            </span>
                          )}
                          {Array.isArray(ev.signals) &&
                            (ev.signals as string[]).map((sig) => (
                              <span key={sig} className="badge">
                                {sig}
                              </span>
                            ))}
                        </div>
                        {typeof (item.proposedPayloadJson as Record<string, unknown>)?.companyUrl === "string" && (
                          <a
                            href={String((item.proposedPayloadJson as Record<string, unknown>).companyUrl)}
                            target="_blank"
                            rel="noreferrer"
                            className="font-mono"
                            style={{ fontSize: "12px", color: "var(--accent-forest)", display: "inline-flex", alignItems: "center", gap: "4px" }}
                          >
                            Visit Website <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                      {typeof ev.description === "string" && ev.description && (
                        <p style={{ margin: 0, fontSize: "13.5px", color: "var(--ink-secondary)" }}>
                          {ev.description}
                        </p>
                      )}
                    </div>

                    <div style={{ maxWidth: "420px" }}>
                      <label className="field-label">
                        Contact Email (Auto-crawled if public — edit before approving)
                      </label>
                      <input
                        className="input"
                        type="email"
                        disabled={!isPending}
                        placeholder="founder@company.com"
                        value={getField(item, "contactEmail")}
                        onChange={(e) => setField(item.id, "contactEmail", e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {item.itemType === "deal_exception" && (
                  <div className="sheet-subtle" style={{ padding: "12px 14px", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
                    <div style={{ fontSize: "13.5px", color: "var(--ink-secondary)" }}>
                      <strong>Alert:</strong> {String(ev.reason || item.subtitle)}
                    </div>
                    <div style={{ display: "flex", gap: "8px" }}>
                      {typeof ev.campaignId === "string" && (
                        <Link href={`/ops/campaigns/${ev.campaignId}`} className="btn btn-secondary btn-sm">
                          Open Campaign
                        </Link>
                      )}
                      {typeof ev.magicToken === "string" && (
                        <Link href={`/d/${ev.magicToken}`} className="btn btn-ghost btn-sm">
                          Deal Room →
                        </Link>
                      )}
                    </div>
                  </div>
                )}

                {cardNotice[item.id] && (
                  <div className="callout callout-error">{cardNotice[item.id]}</div>
                )}

                {/* ACTION BAR: PENDING */}
                {isPending && (
                  <div
                    style={{
                      display: "grid",
                      gap: "10px",
                      paddingTop: "10px",
                      borderTop: "1px solid var(--border-hairline)",
                    }}
                  >
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
                      {item.itemType === "outbound_email" && (
                        <>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={isBusy}
                            onClick={() => {
                              const edited = isItemEdited(item, ["to", "subject", "body"]);
                              resolveItem(
                                item,
                                edited ? "edited_approved" : "approved",
                                ["to", "subject", "body"]
                              );
                            }}
                          >
                            {isBusy ? <Loader2 size={14} /> : <Check size={14} />}
                            {isItemEdited(item, ["to", "subject", "body"])
                              ? "Save Edits & Send (Logs Diff)"
                              : "Approve & Send"}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              navigator.clipboard.writeText(
                                `Subject: ${getField(item, "subject")}\n\n${getField(item, "body")}`
                              );
                              setCopiedId(item.id);
                              setTimeout(() => setCopiedId(null), 1600);
                            }}
                          >
                            <Copy size={13} /> {copiedId === item.id ? "Copied" : "Copy Email"}
                          </button>
                        </>
                      )}

                      {item.itemType === "voice_qa" && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={isBusy}
                          onClick={() => {
                            const edited = isItemEdited(item, ["contactEmail"]);
                            resolveItem(
                              item,
                              edited ? "edited_approved" : "approved",
                              ["contactEmail"]
                            );
                          }}
                        >
                          {isBusy ? <Loader2 size={14} /> : <Check size={14} />}
                          Approve to Vetted Pool
                        </button>
                      )}

                      {item.itemType === "company_prospect" && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={isBusy}
                          onClick={() => {
                            const edited = isItemEdited(item, ["contactEmail"]);
                            resolveItem(
                              item,
                              edited ? "edited_approved" : "approved",
                              ["contactEmail"]
                            );
                          }}
                        >
                          {isBusy ? <Loader2 size={14} /> : <Check size={14} />}
                          Approve for Outreach
                        </button>
                      )}

                      {item.itemType === "deal_exception" && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={isBusy}
                          onClick={() => resolveItem(item, "approved")}
                        >
                          {isBusy ? <Loader2 size={14} /> : <Check size={14} />}
                          Resolve &amp; Nudge (+3d)
                        </button>
                      )}

                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={isBusy}
                        onClick={() => {
                          setRejectingId(rejectingId === item.id ? null : item.id);
                          setRejectReason("");
                        }}
                      >
                        <ThumbsDown size={13} /> Reject (+ Reason)
                      </button>
                    </div>

                    {/* Inline 1-line rejection reason capture */}
                    {rejectingId === item.id && (
                      <div
                        className="sheet-subtle"
                        style={{ padding: "12px 14px", display: "grid", gap: "8px" }}
                      >
                        <span className="kicker-muted">
                          1-Line Rejection Reason (Trains Next Week’s Ranker &amp; Circuit Breaker)
                        </span>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                          {REJECT_PRESETS[item.itemType].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              className="badge"
                              style={{ cursor: "pointer" }}
                              onClick={() => setRejectReason(preset)}
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                          <input
                            className="input"
                            style={{ flex: "1 1 280px" }}
                            placeholder="Why reject? (e.g., hobbyists not buyers)"
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                          />
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={isBusy}
                            onClick={() => resolveItem(item, "rejected")}
                          >
                            Confirm Reject
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* OUTCOME TRACKING BAR: RESOLVED ITEMS */}
                {!isPending && (
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "10px",
                      paddingTop: "10px",
                      borderTop: "1px solid var(--border-hairline)",
                    }}
                  >
                    <div style={{ fontSize: "13px", color: "var(--ink-secondary)" }}>
                      {item.status === "rejected" ? (
                        <>
                          <strong>Rejection Reason:</strong> {item.rejectionReason || "—"}
                        </>
                      ) : (
                        <>
                          <strong>Outcome Stage:</strong>{" "}
                          <span className="badge badge-verified">
                            {item.outcomeStage.replace("_", " ")}
                          </span>
                        </>
                      )}
                    </div>

                    {item.itemType === "outbound_email" && item.status !== "rejected" && (() => {
                      const createdCampaignId =
                        typeof (item.resolvedPayloadJson as Record<string, unknown> | null)
                          ?.createdCampaignId === "string"
                          ? String(
                              (item.resolvedPayloadJson as Record<string, unknown>).createdCampaignId
                            )
                          : null;
                      return (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={
                              isBusy ||
                              item.outcomeStage === "replied" ||
                              item.outcomeStage === "pilot_signed"
                            }
                            onClick={() => recordOutcome(item, "replied")}
                          >
                            Mark Replied
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={
                              isBusy ||
                              item.outcomeStage === "meeting_booked" ||
                              item.outcomeStage === "pilot_signed"
                            }
                            onClick={() => recordOutcome(item, "meeting_booked")}
                          >
                            Booked Call
                          </button>
                          {createdCampaignId ? (
                            <Link
                              href={`/ops/campaigns/${createdCampaignId}`}
                              className="btn btn-primary btn-sm"
                            >
                              <Rocket size={14} /> Open Created Campaign →
                            </Link>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={isBusy || item.outcomeStage === "pilot_signed"}
                              onClick={() => recordOutcome(item, "pilot_signed", true)}
                            >
                              {isBusy ? <Loader2 size={14} /> : <Rocket size={14} />}
                              {item.outcomeStage === "pilot_signed"
                                ? "Pilot Signed"
                                : "Brand Said Yes → Create Campaign"}
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
