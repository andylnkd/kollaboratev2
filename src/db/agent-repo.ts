import fs from "fs";
import os from "os";
import path from "path";
import { and, desc, eq, sql, type SQL } from "drizzle-orm";
import { getDb, getPgPool, isDatabaseConfigured } from "@/db";
import {
  agentRuns,
  approvalQueue,
  decisionEvents,
  type AgentName,
  type AgentRunRecord,
  type ApprovalItemType,
  type ApprovalQueueRecord,
  type ApprovalStatus,
  type DecisionEventRecord,
} from "@/db/schema";

interface LocalAgentStoreData {
  runs: AgentRunRecord[];
  approvals: ApprovalQueueRecord[];
  decisions: DecisionEventRecord[];
  nextDecisionId: number;
}

const LOCAL_AGENT_STORE_PATH =
  process.env.NODE_ENV === "production"
    ? path.join(os.tmpdir(), ".kollaborate-agent-spine.json")
    : path.join(process.cwd(), ".kollaborate-agent-spine.json");

declare global {
  var __kollaborateAgentTablesReady: boolean | undefined;
}

export async function hasAgentTables(): Promise<boolean> {
  if (globalThis.__kollaborateAgentTablesReady === true) return true;
  const pool = getPgPool();
  if (!pool) return false;
  try {
    const res = await pool.query(
      `SELECT to_regclass('public.agent_runs') AS a, to_regclass('public.approval_queue') AS b, to_regclass('public.decision_events') AS c`
    );
    const ready = Boolean(res.rows[0]?.a && res.rows[0]?.b && res.rows[0]?.c);
    if (ready) globalThis.__kollaborateAgentTablesReady = true;
    return ready;
  } catch {
    return false;
  }
}

async function getAgentDb() {
  if (!isDatabaseConfigured()) return null;
  const ready = await hasAgentTables();
  return ready ? getDb() : null;
}

function reviveDates<T>(obj: T): T {
  const isoRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === "string" && isoRegex.test(obj)) {
    return new Date(obj) as unknown as T;
  }
  if (Array.isArray(obj)) {
    return obj.map((item) => reviveDates(item)) as unknown as T;
  }
  if (typeof obj === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      out[k] = reviveDates(v);
    }
    return out as T;
  }
  return obj;
}

function readLocalAgentStore(): LocalAgentStoreData {
  if (!fs.existsSync(LOCAL_AGENT_STORE_PATH)) {
    const empty: LocalAgentStoreData = {
      runs: [],
      approvals: [],
      decisions: [],
      nextDecisionId: 1,
    };
    fs.writeFileSync(LOCAL_AGENT_STORE_PATH, JSON.stringify(empty, null, 2), "utf8");
    return empty;
  }
  const raw = fs.readFileSync(LOCAL_AGENT_STORE_PATH, "utf8");
  return reviveDates(JSON.parse(raw) as LocalAgentStoreData);
}

function writeLocalAgentStore(data: LocalAgentStoreData): void {
  fs.writeFileSync(LOCAL_AGENT_STORE_PATH, JSON.stringify(data, null, 2), "utf8");
}

export interface AgentHealthStat {
  itemType: ApprovalItemType;
  decisions7d: number;
  accepted7d: number;
  rejected7d: number;
  acceptRatePct: number | null;
  circuitBreakerTripped: boolean;
}

export interface ExperimentScorecardRow {
  vertical: string;
  experimentId: string;
  policyVersion: string;
  itemType: ApprovalItemType;
  totalDecisions: number;
  accepted: number;
  edited: number;
  rejected: number;
  acceptRatePct: number;
  replied: number;
  meetingsBooked: number;
  pilotsSigned: number;
}

export const agentRepo = {
  async getStorageStatus(): Promise<"postgres" | "local_fallback"> {
    const ready = await hasAgentTables();
    return ready ? "postgres" : "local_fallback";
  },

  async createRun(
    input: Omit<AgentRunRecord, "startedAt" | "finishedAt"> & { finishedAt?: Date | null }
  ): Promise<AgentRunRecord> {
    const db = await getAgentDb();
    const now = new Date();
    if (db) {
      const [created] = await db
        .insert(agentRuns)
        .values({
          ...input,
          startedAt: now,
          finishedAt: input.finishedAt ?? now,
        })
        .returning();
      return created;
    }
    const store = readLocalAgentStore();
    const record: AgentRunRecord = {
      ...input,
      startedAt: now,
      finishedAt: input.finishedAt ?? now,
    };
    store.runs.unshift(record);
    store.runs = store.runs.slice(0, 200);
    writeLocalAgentStore(store);
    return record;
  },

  async listRuns(limit = 40): Promise<AgentRunRecord[]> {
    const db = await getAgentDb();
    if (db) {
      return db.select().from(agentRuns).orderBy(desc(agentRuns.startedAt)).limit(limit);
    }
    return readLocalAgentStore().runs.slice(0, limit);
  },

  async hasRecentApprovalForTarget(
    itemType: ApprovalItemType,
    targetRef: string,
    cooldownDays = 30
  ): Promise<boolean> {
    const cutoff = Date.now() - cooldownDays * 86_400_000;
    const db = await getAgentDb();
    if (db) {
      const rows = await db
        .select()
        .from(approvalQueue)
        .where(and(eq(approvalQueue.itemType, itemType), eq(approvalQueue.targetRef, targetRef)))
        .orderBy(desc(approvalQueue.createdAt))
        .limit(1);
      const latest = rows[0];
      if (!latest) return false;
      if (latest.status === "pending") return true;
      return latest.createdAt.getTime() >= cutoff;
    }
    const store = readLocalAgentStore();
    const match = store.approvals.find(
      (a) => a.itemType === itemType && a.targetRef === targetRef
    );
    if (!match) return false;
    if (match.status === "pending") return true;
    return new Date(match.createdAt).getTime() >= cutoff;
  },

  async enqueueApproval(
    input: Omit<
      ApprovalQueueRecord,
      "createdAt" | "resolvedAt" | "resolvedPayloadJson" | "rejectionReason" | "outcomeStage" | "status"
    >
  ): Promise<ApprovalQueueRecord> {
    const db = await getAgentDb();
    const now = new Date();
    if (db) {
      const [created] = await db
        .insert(approvalQueue)
        .values({
          ...input,
          status: "pending",
          resolvedPayloadJson: null,
          rejectionReason: null,
          outcomeStage: "none",
          createdAt: now,
          resolvedAt: null,
        })
        .returning();
      return created;
    }
    const store = readLocalAgentStore();
    const record: ApprovalQueueRecord = {
      ...input,
      status: "pending",
      resolvedPayloadJson: null,
      rejectionReason: null,
      outcomeStage: "none",
      createdAt: now,
      resolvedAt: null,
    };
    store.approvals.unshift(record);
    writeLocalAgentStore(store);
    return record;
  },

  async listApprovals(filter?: {
    status?: ApprovalStatus | "all";
    itemType?: ApprovalItemType | "all";
    vertical?: string;
    limit?: number;
  }): Promise<ApprovalQueueRecord[]> {
    const limit = filter?.limit ?? 100;
    const db = await getAgentDb();
    if (db) {
      const conditions: SQL[] = [];
      if (filter?.status && filter.status !== "all") {
        conditions.push(eq(approvalQueue.status, filter.status));
      }
      if (filter?.itemType && filter.itemType !== "all") {
        conditions.push(eq(approvalQueue.itemType, filter.itemType));
      }
      if (filter?.vertical) {
        conditions.push(sql`lower(${approvalQueue.vertical}) = lower(${filter.vertical})`);
      }

      const query = db.select().from(approvalQueue);
      const filteredQuery = conditions.length > 0 ? query.where(and(...conditions)) : query;
      return filteredQuery
        .orderBy(desc(approvalQueue.score), desc(approvalQueue.createdAt))
        .limit(limit);
    }

    const rows = [...readLocalAgentStore().approvals].sort(
      (a, b) =>
        b.score - a.score ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return rows
      .filter((r) => {
        if (filter?.status && filter.status !== "all" && r.status !== filter.status) return false;
        if (filter?.itemType && filter.itemType !== "all" && r.itemType !== filter.itemType)
          return false;
        if (filter?.vertical && r.vertical.toLowerCase() !== filter.vertical.toLowerCase())
          return false;
        return true;
      })
      .slice(0, limit);
  },

  async getApprovalById(id: string): Promise<ApprovalQueueRecord | null> {
    const db = await getAgentDb();
    if (db) {
      const rows = await db
        .select()
        .from(approvalQueue)
        .where(eq(approvalQueue.id, id))
        .limit(1);
      return rows[0] ?? null;
    }
    return readLocalAgentStore().approvals.find((a) => a.id === id) ?? null;
  },

  async updateApproval(
    id: string,
    patch: Partial<
      Pick<
        ApprovalQueueRecord,
        "status" | "resolvedPayloadJson" | "rejectionReason" | "outcomeStage" | "resolvedAt"
      >
    >
  ): Promise<ApprovalQueueRecord | null> {
    const db = await getAgentDb();
    if (db) {
      const [updated] = await db
        .update(approvalQueue)
        .set(patch)
        .where(eq(approvalQueue.id, id))
        .returning();
      return updated ?? null;
    }
    const store = readLocalAgentStore();
    const idx = store.approvals.findIndex((a) => a.id === id);
    if (idx === -1) return null;
    store.approvals[idx] = { ...store.approvals[idx], ...patch };
    writeLocalAgentStore(store);
    return store.approvals[idx];
  },

  async recordDecisionEvent(
    input: Omit<DecisionEventRecord, "id" | "createdAt">
  ): Promise<DecisionEventRecord> {
    const db = await getAgentDb();
    const now = new Date();
    if (db) {
      const [created] = await db
        .insert(decisionEvents)
        .values({ ...input, createdAt: now })
        .returning();
      return created;
    }
    const store = readLocalAgentStore();
    const record: DecisionEventRecord = {
      id: store.nextDecisionId++,
      ...input,
      createdAt: now,
    };
    store.decisions.unshift(record);
    writeLocalAgentStore(store);
    return record;
  },

  async listDecisions(limit = 200): Promise<DecisionEventRecord[]> {
    const db = await getAgentDb();
    if (db) {
      return db.select().from(decisionEvents).orderBy(desc(decisionEvents.createdAt)).limit(limit);
    }
    return readLocalAgentStore().decisions.slice(0, limit);
  },

  /**
   * Computes 7-day accept rate per item type and trips the <30% circuit breaker
   * once at least 10 human decisions have been recorded in the last 7 days.
   */
  async getAgentHealthMetrics(): Promise<AgentHealthStat[]> {
    const decisions = await this.listDecisions(500);
    const cutoff = Date.now() - 7 * 86_400_000;
    const recent = decisions.filter((d) => new Date(d.createdAt).getTime() >= cutoff);
    const types: ApprovalItemType[] = [
      "outbound_email",
      "voice_qa",
      "company_prospect",
      "deal_exception",
    ];

    return types.map((itemType) => {
      const rows = recent.filter((r) => r.itemType === itemType);
      const accepted = rows.filter(
        (r) => r.decision === "approved" || r.decision === "edited_approved"
      ).length;
      const rejected = rows.filter((r) => r.decision === "rejected").length;
      const total = rows.length;
      const acceptRatePct = total > 0 ? Math.round((accepted / total) * 100) : null;
      return {
        itemType,
        decisions7d: total,
        accepted7d: accepted,
        rejected7d: rejected,
        acceptRatePct,
        circuitBreakerTripped: total >= 10 && acceptRatePct !== null && acceptRatePct < 30,
      };
    });
  },

  async getExperimentScorecard(): Promise<ExperimentScorecardRow[]> {
    const [approvals, decisions] = await Promise.all([
      this.listApprovals({ status: "all", limit: 400 }),
      this.listDecisions(400),
    ]);
    const approvalMap = new Map(approvals.map((a) => [a.id, a]));
    const groups = new Map<string, ExperimentScorecardRow>();

    for (const d of decisions) {
      const key = `${d.vertical}||${d.experimentId}||${d.policyVersion}||${d.itemType}`;
      let row = groups.get(key);
      if (!row) {
        row = {
          vertical: d.vertical,
          experimentId: d.experimentId,
          policyVersion: d.policyVersion,
          itemType: d.itemType,
          totalDecisions: 0,
          accepted: 0,
          edited: 0,
          rejected: 0,
          acceptRatePct: 0,
          replied: 0,
          meetingsBooked: 0,
          pilotsSigned: 0,
        };
        groups.set(key, row);
      }
      row.totalDecisions += 1;
      if (d.decision === "approved") row.accepted += 1;
      else if (d.decision === "edited_approved") {
        row.accepted += 1;
        row.edited += 1;
      } else if (d.decision === "rejected") {
        row.rejected += 1;
      }

      const app = approvalMap.get(d.approvalId);
      const stage = app?.outcomeStage || d.outcomeStage;
      if (stage === "replied" || stage === "meeting_booked" || stage === "pilot_signed") {
        row.replied += 1;
      }
      if (stage === "meeting_booked" || stage === "pilot_signed") {
        row.meetingsBooked += 1;
      }
      if (stage === "pilot_signed") {
        row.pilotsSigned += 1;
      }
    }

    return Array.from(groups.values())
      .map((r) => ({
        ...r,
        acceptRatePct:
          r.totalDecisions > 0 ? Math.round((r.accepted / r.totalDecisions) * 100) : 0,
      }))
      .sort((a, b) => b.totalDecisions - a.totalDecisions);
  },

  async isCircuitBreakerTrippedForAgent(agentName: AgentName): Promise<boolean> {
    const map: Record<AgentName, ApprovalItemType> = {
      discover_youtube_voices: "voice_qa",
      select_daily_companies: "company_prospect",
      draft_brand_outreach: "outbound_email",
      run_deal_watchdog: "deal_exception",
    };
    const stats = await this.getAgentHealthMetrics();
    const stat = stats.find((s) => s.itemType === map[agentName]);
    return Boolean(stat?.circuitBreakerTripped);
  },
};
