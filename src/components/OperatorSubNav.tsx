"use client";

import Link from "next/link";
import { Activity, Database, Inbox } from "lucide-react";

interface Props {
  active: "inbox" | "agents" | "explore";
  pendingCount?: number;
  llmUsage?: {
    callsToday: number;
    dailyCap: number;
    provider: string | null;
  };
  agentStorageStatus?: "postgres" | "local_fallback";
}

export default function OperatorSubNav({
  active,
  pendingCount,
  llmUsage,
  agentStorageStatus,
}: Props) {
  const links: Array<{
    key: "inbox" | "agents" | "explore";
    href: string;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      key: "inbox",
      href: "/ops",
      label: "Decision Inbox",
      icon: <Inbox size={14} />,
      badge: pendingCount,
    },
    {
      key: "agents",
      href: "/ops/agents",
      label: "Agents & Experiments",
      icon: <Activity size={14} />,
    },
    {
      key: "explore",
      href: "/explore",
      label: "Company Atlas",
      icon: <Database size={14} />,
    },
  ];

  return (
    <div
      className="sheet-subtle"
      style={{
        padding: "10px 14px",
        marginBottom: "24px",
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "12px",
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px" }}>
        <span
          className="kicker"
          style={{ marginRight: "8px", paddingRight: "10px", borderRight: "1px solid var(--border-strong)" }}
        >
          Operator Console
        </span>
        {links.map((item) => {
          const isCurrent = active === item.key;
          return (
            <Link
              key={item.key}
              href={item.href}
              className={`tab-btn ${isCurrent ? "tab-btn-active" : ""}`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "6px 12px",
                fontSize: "13px",
              }}
            >
              {item.icon}
              <span>{item.label}</span>
              {typeof item.badge === "number" && item.badge > 0 && (
                <span
                  className="badge badge-verified"
                  style={{ padding: "1px 7px", fontSize: "10.5px" }}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
        {llmUsage && (
          <span
            className={`badge ${
              llmUsage.callsToday >= llmUsage.dailyCap ? "badge-danger" : ""
            }`}
            title={`Active LLM provider: ${llmUsage.provider}`}
          >
            LLM Today: {llmUsage.callsToday}/{llmUsage.dailyCap}
          </span>
        )}
        {agentStorageStatus && (
          <span
            className={`badge ${
              agentStorageStatus === "postgres" ? "badge-verified" : "badge-warn"
            }`}
          >
            Agent Spine: {agentStorageStatus === "postgres" ? "PostgreSQL" : "Local Fallback"}
          </span>
        )}
      </div>
    </div>
  );
}
