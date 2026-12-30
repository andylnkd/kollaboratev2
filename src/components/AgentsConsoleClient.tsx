"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Cpu,
  RefreshCw,
  ShieldAlert,
  Terminal,
} from "lucide-react";
import type { AgentHealthStat, ExperimentScorecardRow } from "@/db/agent-repo";
import type { AgentRunRecord, ApprovalItemType } from "@/db/schema";
import type { LlmUsageSnapshot } from "@/components/DecisionInbox";
import OperatorSubNav from "@/components/OperatorSubNav";

interface Props {
  initialRuns: AgentRunRecord[];
  initialHealth: AgentHealthStat[];
  initialScorecard: ExperimentScorecardRow[];
  initialLlmUsage: LlmUsageSnapshot;
  storageStatus: "postgres" | "local_fallback";
  pendingCount: number;
  appUrl: string;
}

const ITEM_TYPE_LABELS: Record<ApprovalItemType, string> = {
  outbound_email: "Brand Outreach Emails",
  voice_qa: "YouTube Voice Discovery",
  company_prospect: "Daily Company Selection",
  deal_exception: "Deal Watchdog Alerts",
};

const MIGRATION_CMD =
  "sudo -u postgres psql -d kollaborate -f /opt/kollaboratev2/scripts/hetzner-agent-spine.sql";

const MCP_TOOLS = [
  "select_daily_companies",
  "discover_youtube_voices",
  "draft_brand_outreach",
  "run_deal_watchdog",
  "list_approval_queue",
  "resolve_approval_item",
  "search_companies",
  "analyze_brand_url",
  "audit_voice_channel",
  "list_campaigns",
  "create_campaign",
  "create_deal_room",
  "list_followups",
  "verify_published_video",
];

function formatCost(cents: number): string {
  if (!cents) return "$0.00";
  return `$${(cents / 100).toFixed(3)}`;
}

function formatWhen(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function AgentsConsoleClient({
  initialRuns,
  initialHealth,
  initialScorecard,
  initialLlmUsage,
  storageStatus,
  pendingCount,
  appUrl,
}: Props) {
  const [runs, setRuns] = useState(initialRuns);
  const [health, setHealth] = useState(initialHealth);
  const [scorecard, setScorecard] = useState(initialScorecard);
  const [llmUsage, setLlmUsage] = useState(initialLlmUsage);
  const [liveStorage, setLiveStorage] = useState(storageStatus);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  async function refreshTelemetry() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/ops/agents/run");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.runs)) setRuns(data.runs);
        if (Array.isArray(data.health)) setHealth(data.health);
        if (Array.isArray(data.scorecard)) setScorecard(data.scorecard);
        if (data.llmUsage) setLlmUsage(data.llmUsage);
        if (data.storageStatus) setLiveStorage(data.storageStatus);
      }
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: "24px" }}>
      <OperatorSubNav
        active="agents"
        pendingCount={pendingCount}
        llmUsage={llmUsage}
        agentStorageStatus={liveStorage}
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
          <span className="kicker">Model Routing · Cost Guardrails · Scientific Discovery</span>
          <h1 style={{ fontSize: "34px", marginTop: "4px" }}>Agents &amp; Experiment Scorecard</h1>
          <p style={{ margin: "4px 0 0", color: "var(--ink-secondary)", fontSize: "14.5px" }}>
            Track macro vertical performance, micro model-tier conversion rates, 7-day accept-rate
            circuit breakers, and MCP automation runs.
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <Link href="/ops" className="btn btn-secondary btn-sm">
            ← Back to Decision Inbox
          </Link>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={refreshing}
            onClick={refreshTelemetry}
          >
            <RefreshCw size={13} /> {refreshing ? "Refreshing..." : "Refresh Telemetry"}
          </button>
        </div>
      </div>

      {/* Postgres Migration Banner (shown only if tables aren't migrated yet) */}
      {liveStorage === "local_fallback" && (
        <div className="callout callout-warn" style={{ display: "grid", gap: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 600 }}>
            <AlertTriangle size={16} />
            Agent Spine tables are running in Local Fallback Mode
          </div>
          <p style={{ margin: 0, fontSize: "13.5px" }}>
            Everything works right now for testing, but to persist{" "}
            <code className="font-mono">agent_runs</code>,{" "}
            <code className="font-mono">approval_queue</code>, and{" "}
            <code className="font-mono">decision_events</code> permanently in PostgreSQL, run this
            one-line idempotent migration on your Hetzner server:
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <code
              className="font-mono"
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-strong)",
                padding: "7px 10px",
                borderRadius: "var(--radius-sm)",
                fontSize: "12px",
                flex: "1 1 380px",
              }}
            >
              {MIGRATION_CMD}
            </code>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                navigator.clipboard.writeText(MIGRATION_CMD);
                setCopiedCmd(true);
                setTimeout(() => setCopiedCmd(false), 1800);
              }}
            >
              <Copy size={13} /> {copiedCmd ? "Copied" : "Copy SQL Command"}
            </button>
          </div>
        </div>
      )}

      {/* SECTION 1: MODEL ROUTER & COST GUARDRAILS */}
      <div className="grid-2">
        <section className="sheet" style={{ padding: "20px 22px", display: "grid", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <span className="kicker">Right-Sized Model Router</span>
              <h2 style={{ fontSize: "22px", marginTop: "4px" }}>Daily LLM Call Cap &amp; Tiers</h2>
            </div>
            <Cpu size={20} color="#14532D" />
          </div>

          <div className="grid-3" style={{ gap: "10px" }}>
            <div className="metric-cell" style={{ padding: "12px" }}>
              <div className="kicker-muted">Calls Today</div>
              <div className="metric-value" style={{ fontSize: "24px" }}>
                {llmUsage.callsToday}
                <span style={{ fontSize: "13px", color: "var(--ink-muted)" }}>
                  /{llmUsage.dailyCap}
                </span>
              </div>
              <div className="metric-sub">{llmUsage.remaining} remaining today</div>
            </div>
            <div className="metric-cell" style={{ padding: "12px" }}>
              <div className="kicker-muted">Active Provider</div>
              <div className="font-mono" style={{ fontSize: "14px", fontWeight: 600, marginTop: "10px" }}>
                {llmUsage.provider || "none ($0 mode)"}
              </div>
              <div className="metric-sub">Auto-falls back to $0 templates</div>
            </div>
            <div className="metric-cell" style={{ padding: "12px" }}>
              <div className="kicker-muted">Default Tier</div>
              <div className="font-mono" style={{ fontSize: "14px", fontWeight: 600, marginTop: "10px", color: "var(--accent-forest)" }}>
                deterministic
              </div>
              <div className="metric-sub">$0.00 baseline first</div>
            </div>
          </div>

          <div className="sheet-subtle" style={{ padding: "10px 12px", fontSize: "12.5px", color: "var(--ink-secondary)" }}>
            <div>
              <strong>Fast Open Tier:</strong> <code className="font-mono">{llmUsage.fastModel}</code>
            </div>
            <div style={{ marginTop: "4px" }}>
              <strong>Reasoning Tier:</strong> <code className="font-mono">{llmUsage.reasoningModel}</code>
            </div>
          </div>
        </section>

        {/* MCP Harness Connectivity */}
        <section className="sheet" style={{ padding: "20px 22px", display: "grid", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <span className="kicker">External Agent &amp; Cron Surface</span>
              <h2 style={{ fontSize: "22px", marginTop: "4px" }}>MCP Server ({MCP_TOOLS.length} Tools)</h2>
            </div>
            <Terminal size={20} color="#14532D" />
          </div>
          <p style={{ margin: 0, fontSize: "13.5px", color: "var(--ink-secondary)" }}>
            Every operator sprint tool is callable over JSON-RPC 2.0 at{" "}
            <code className="font-mono">{appUrl}/api/mcp</code> using{" "}
            <code className="font-mono">Authorization: Bearer KOLLABORATE_API_KEY</code>. Any
            external harness writes straight into the same Decision Inbox.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            {MCP_TOOLS.map((tool) => (
              <span key={tool} className="badge font-mono" style={{ fontSize: "10.5px" }}>
                {tool}
              </span>
            ))}
          </div>
        </section>
      </div>

      {/* SECTION 2: 7-DAY CIRCUIT BREAKERS */}
      <section className="sheet" style={{ padding: "20px 22px", display: "grid", gap: "14px" }}>
        <div>
          <span className="kicker">Quality Guardrails · Auto-Pause &lt; 30% Accept Rate</span>
          <h2 style={{ fontSize: "22px", marginTop: "4px" }}>7-Day Human Accept-Rate Health</h2>
        </div>

        <div className="grid-4">
          {health.map((h) => (
            <div key={h.itemType} className="metric-cell" style={{ padding: "14px 16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px" }}>
                <span className="kicker-muted">{ITEM_TYPE_LABELS[h.itemType]}</span>
                {h.circuitBreakerTripped ? (
                  <ShieldAlert size={15} color="#991B1B" />
                ) : (
                  <CheckCircle2 size={15} color="#14532D" />
                )}
              </div>
              <div className="metric-value" style={{ fontSize: "26px" }}>
                {h.acceptRatePct === null ? "—" : `${h.acceptRatePct}%`}
              </div>
              <div className="metric-sub">
                {h.decisions7d} decisions ({h.accepted7d} accepted · {h.rejected7d} rejected)
              </div>
              <div style={{ marginTop: "8px" }}>
                {h.circuitBreakerTripped ? (
                  <span className="badge badge-danger">Paused (&lt;30% floor)</span>
                ) : (
                  <span className="badge badge-verified">Healthy</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 3: MACRO-TO-MICRO EXPERIMENT SCORECARD */}
      <section className="sheet" style={{ padding: "20px 22px", display: "grid", gap: "14px" }}>
        <div>
          <span className="kicker">Scientific Commercial Discovery</span>
          <h2 style={{ fontSize: "22px", marginTop: "4px" }}>
            Macro-to-Micro Experiment Scorecard
          </h2>
          <p style={{ margin: "4px 0 0", fontSize: "13.5px", color: "var(--ink-secondary)" }}>
            Compare verticals, prompt/model variants, human edit rates, replies, and signed pilots
            side by side. Double down where buyers convert; kill weak verticals fast.
          </p>
        </div>

        {scorecard.length === 0 ? (
          <div className="sheet-subtle" style={{ padding: "20px", textAlign: "center", fontSize: "14px", color: "var(--ink-secondary)" }}>
            No recorded human decisions yet. Approve, edit, or reject items in the{" "}
            <Link href="/ops" style={{ color: "var(--accent-forest)", textDecoration: "underline" }}>
              Decision Inbox
            </Link>{" "}
            to populate your live scorecard.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="editorial-table" style={{ fontSize: "12.5px" }}>
              <thead>
                <tr>
                  <th style={{ padding: "8px 10px", whiteSpace: "nowrap" }}>Vertical / Experiment</th>
                  <th style={{ padding: "8px 10px", whiteSpace: "nowrap" }}>Policy / Variant</th>
                  <th style={{ padding: "8px 10px", whiteSpace: "nowrap" }}>Type</th>
                  <th style={{ padding: "8px 8px", whiteSpace: "nowrap" }}>Decisions</th>
                  <th style={{ padding: "8px 8px", whiteSpace: "nowrap" }}>Accept %</th>
                  <th style={{ padding: "8px 8px", whiteSpace: "nowrap" }}>Edited</th>
                  <th style={{ padding: "8px 8px", whiteSpace: "nowrap" }}>Replied</th>
                  <th style={{ padding: "8px 8px", whiteSpace: "nowrap" }}>Meetings</th>
                  <th style={{ padding: "8px 8px", whiteSpace: "nowrap" }}>Pilots</th>
                </tr>
              </thead>
              <tbody>
                {scorecard.map((row) => (
                  <tr key={`${row.vertical}-${row.experimentId}-${row.policyVersion}-${row.itemType}`}>
                    <td style={{ padding: "10px 10px" }}>
                      <strong>{row.vertical}</strong>
                      <div className="font-mono" style={{ fontSize: "11px", color: "var(--ink-muted)" }}>
                        {row.experimentId}
                      </div>
                    </td>
                    <td className="font-mono" style={{ padding: "10px 10px", fontSize: "11.5px", whiteSpace: "nowrap" }}>
                      {row.policyVersion}
                    </td>
                    <td style={{ padding: "10px 10px", whiteSpace: "nowrap" }}>
                      <span className="badge" style={{ whiteSpace: "nowrap" }}>
                        {row.itemType.replace("_", " ")}
                      </span>
                    </td>
                    <td className="font-mono" style={{ padding: "10px 8px", whiteSpace: "nowrap" }}>
                      {row.totalDecisions}
                    </td>
                    <td style={{ padding: "10px 8px", whiteSpace: "nowrap" }}>
                      <span
                        className={`badge ${
                          row.acceptRatePct >= 60
                            ? "badge-verified"
                            : row.acceptRatePct < 30
                              ? "badge-danger"
                              : "badge-warn"
                        }`}
                        style={{ whiteSpace: "nowrap" }}
                      >
                        {row.acceptRatePct}%
                      </span>
                    </td>
                    <td className="font-mono" style={{ padding: "10px 8px", whiteSpace: "nowrap" }}>
                      {row.edited}
                    </td>
                    <td className="font-mono" style={{ padding: "10px 8px", whiteSpace: "nowrap" }}>
                      {row.replied}
                    </td>
                    <td className="font-mono" style={{ padding: "10px 8px", whiteSpace: "nowrap" }}>
                      {row.meetingsBooked}
                    </td>
                    <td
                      className="font-mono"
                      style={{ padding: "10px 8px", fontWeight: 600, color: "var(--accent-forest)", whiteSpace: "nowrap" }}
                    >
                      {row.pilotsSigned}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* SECTION 4: RECENT AGENT RUNS */}
      <section className="sheet" style={{ padding: "20px 22px", display: "grid", gap: "14px" }}>
        <div>
          <span className="kicker">Execution Audit Log</span>
          <h2 style={{ fontSize: "22px", marginTop: "4px" }}>Recent Agent Runs ({runs.length})</h2>
        </div>

        {runs.length === 0 ? (
          <div className="sheet-subtle" style={{ padding: "20px", textAlign: "center", fontSize: "14px", color: "var(--ink-secondary)" }}>
            No agent runs recorded yet. Launch a vertical sprint from the{" "}
            <Link href="/ops" style={{ color: "var(--accent-forest)", textDecoration: "underline" }}>
              Decision Inbox
            </Link>{" "}
            or trigger any tool via <code className="font-mono">/api/mcp</code>.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="editorial-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Agent</th>
                  <th>Vertical</th>
                  <th>Tier / Trigger</th>
                  <th>Queued</th>
                  <th>Est. Cost</th>
                  <th>Summary</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td className="font-mono" style={{ fontSize: "12px", whiteSpace: "nowrap" }}>
                      {formatWhen(r.startedAt)}
                    </td>
                    <td>
                      <strong className="font-mono" style={{ fontSize: "12.5px" }}>
                        {r.agentName}
                      </strong>
                      <div style={{ fontSize: "11.5px", color: "var(--ink-muted)" }}>
                        {r.experimentId}
                      </div>
                    </td>
                    <td>{r.vertical}</td>
                    <td>
                      <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                        <span className="badge font-mono">{r.modelTier}</span>
                        <span className="badge font-mono">{r.trigger}</span>
                      </div>
                    </td>
                    <td className="font-mono" style={{ whiteSpace: "nowrap" }}>
                      {r.itemsProcessed} → <strong>{r.itemsEnqueued}</strong>
                    </td>
                    <td className="font-mono" style={{ whiteSpace: "nowrap" }}>
                      {formatCost(r.estCostUsdCents)}
                    </td>
                    <td style={{ fontSize: "13px", color: "var(--ink-secondary)", maxWidth: "360px" }}>
                      {r.status === "paused_circuit_breaker" && (
                        <span className="badge badge-danger" style={{ marginRight: "6px" }}>
                          Paused
                        </span>
                      )}
                      {r.summary}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
