import fs from "fs";
import os from "os";
import path from "path";
import { desc, eq } from "drizzle-orm";
import { getDb, hasV2Tables, isDatabaseConfigured } from "@/db";
import {
  campaigns,
  voices,
  deals,
  dealEvents,
  linkClicks,
  conversionEvents,
  videoSnapshots,
  leads,
  type CampaignRecord,
  type VoiceRecord,
  type DealRecord,
  type DealEventRecord,
  type ConversionEventRecord,
  type VideoSnapshotRecord,
  type LeadRecord,
} from "@/db/schema";
import { createSeedStoreData, type LocalStoreData } from "@/db/seed-data";

const LOCAL_STORE_PATH =
  process.env.NODE_ENV === "production"
    ? path.join(os.tmpdir(), ".kollaborate-local-store.json")
    : path.join(process.cwd(), ".kollaborate-local-store.json");

async function getActiveDb() {
  if (!isDatabaseConfigured()) return null;
  const ready = await hasV2Tables();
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

function readLocalStore(): LocalStoreData {
  if (!fs.existsSync(LOCAL_STORE_PATH)) {
    const seeded = createSeedStoreData();
    fs.writeFileSync(LOCAL_STORE_PATH, JSON.stringify(seeded, null, 2), "utf8");
    return seeded;
  }
  const raw = fs.readFileSync(LOCAL_STORE_PATH, "utf8");
  return reviveDates(JSON.parse(raw) as LocalStoreData);
}

function writeLocalStore(data: LocalStoreData): void {
  fs.writeFileSync(LOCAL_STORE_PATH, JSON.stringify(data, null, 2), "utf8");
}

export interface EnrichedDeal extends DealRecord {
  voice: VoiceRecord;
  campaign: CampaignRecord;
  verifiedClicks: number;
  conversionsCount: number;
  demosBooked: number;
  latestSnapshot: VideoSnapshotRecord | null;
  events: DealEventRecord[];
}

export function getStorageMode(): "postgres" | "local_file" {
  return isDatabaseConfigured() && globalThis.__kollaborateV2TablesReady ? "postgres" : "local_file";
}

export const repo = {
  async listCampaigns(): Promise<CampaignRecord[]> {
    const db = await getActiveDb();
    if (db) {
      return db.select().from(campaigns).orderBy(desc(campaigns.createdAt));
    }
    const store = readLocalStore();
    return [...store.campaigns].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async getCampaignById(id: string): Promise<CampaignRecord | null> {
    const db = await getActiveDb();
    if (db) {
      const rows = await db.select().from(campaigns).where(eq(campaigns.id, id)).limit(1);
      return rows[0] ?? null;
    }
    return readLocalStore().campaigns.find((c) => c.id === id) ?? null;
  },

  async getCampaignByClientToken(token: string): Promise<CampaignRecord | null> {
    const db = await getActiveDb();
    if (db) {
      const rows = await db
        .select()
        .from(campaigns)
        .where(eq(campaigns.clientToken, token))
        .limit(1);
      return rows[0] ?? null;
    }
    return readLocalStore().campaigns.find((c) => c.clientToken === token) ?? null;
  },

  async createCampaign(input: Omit<CampaignRecord, "createdAt" | "updatedAt">): Promise<CampaignRecord> {
    const db = await getActiveDb();
    const now = new Date();
    if (db) {
      const [inserted] = await db
        .insert(campaigns)
        .values({ ...input, createdAt: now, updatedAt: now })
        .returning();
      return inserted;
    }
    const store = readLocalStore();
    const record: CampaignRecord = { ...input, createdAt: now, updatedAt: now };
    store.campaigns.unshift(record);
    writeLocalStore(store);
    return record;
  },

  async listVoices(): Promise<VoiceRecord[]> {
    const db = await getActiveDb();
    if (db) {
      return db.select().from(voices).orderBy(desc(voices.buyerDensityScore));
    }
    const store = readLocalStore();
    return [...store.voices].sort((a, b) => b.buyerDensityScore - a.buyerDensityScore);
  },

  async getVoiceById(id: string): Promise<VoiceRecord | null> {
    const db = await getActiveDb();
    if (db) {
      const rows = await db.select().from(voices).where(eq(voices.id, id)).limit(1);
      return rows[0] ?? null;
    }
    return readLocalStore().voices.find((v) => v.id === id) ?? null;
  },

  async upsertVoice(input: Omit<VoiceRecord, "createdAt" | "updatedAt">): Promise<VoiceRecord> {
    const db = await getActiveDb();
    const now = new Date();
    if (db) {
      const existing = await db.select().from(voices).where(eq(voices.id, input.id)).limit(1);
      if (existing.length > 0) {
        const [updated] = await db
          .update(voices)
          .set({ ...input, updatedAt: now })
          .where(eq(voices.id, input.id))
          .returning();
        return updated;
      }
      const [inserted] = await db
        .insert(voices)
        .values({ ...input, createdAt: now, updatedAt: now })
        .returning();
      return inserted;
    }
    const store = readLocalStore();
    const idx = store.voices.findIndex((v) => v.id === input.id);
    const record: VoiceRecord = {
      ...input,
      createdAt: idx >= 0 ? store.voices[idx].createdAt : now,
      updatedAt: now,
    };
    if (idx >= 0) store.voices[idx] = record;
    else store.voices.unshift(record);
    writeLocalStore(store);
    return record;
  },

  async updateVoice(id: string, patch: Partial<VoiceRecord>): Promise<VoiceRecord | null> {
    const db = await getActiveDb();
    const now = new Date();
    if (db) {
      const [updated] = await db
        .update(voices)
        .set({ ...patch, updatedAt: now })
        .where(eq(voices.id, id))
        .returning();
      return updated ?? null;
    }
    const store = readLocalStore();
    const idx = store.voices.findIndex((v) => v.id === id);
    if (idx < 0) return null;
    store.voices[idx] = { ...store.voices[idx], ...patch, updatedAt: now };
    writeLocalStore(store);
    return store.voices[idx];
  },

  async listDeals(campaignId?: string): Promise<EnrichedDeal[]> {
    const db = await getActiveDb();
    if (db) {
      const dealRows = campaignId
        ? await db.select().from(deals).where(eq(deals.campaignId, campaignId)).orderBy(desc(deals.updatedAt))
        : await db.select().from(deals).orderBy(desc(deals.updatedAt));
      const allVoices = await db.select().from(voices);
      const allCampaigns = await db.select().from(campaigns);
      const allClicks = await db.select().from(linkClicks);
      const allConversions = await db.select().from(conversionEvents);
      const allSnapshots = await db.select().from(videoSnapshots).orderBy(desc(videoSnapshots.capturedAt));
      const allEvents = await db.select().from(dealEvents).orderBy(desc(dealEvents.createdAt));

      const voiceMap = new Map(allVoices.map((v) => [v.id, v]));
      const campMap = new Map(allCampaigns.map((c) => [c.id, c]));

      return dealRows
        .map((d) => {
          const v = voiceMap.get(d.voiceId);
          const c = campMap.get(d.campaignId);
          if (!v || !c) return null;
          const dClicks = allClicks.filter((cl) => cl.dealId === d.id && !cl.isBot);
          const dConvs = allConversions.filter((cv) => cv.dealId === d.id);
          const dSnap = allSnapshots.find((s) => s.dealId === d.id) ?? null;
          const dEvents = allEvents.filter((ev) => ev.dealId === d.id);
          return {
            ...d,
            voice: v,
            campaign: c,
            verifiedClicks: dClicks.length,
            conversionsCount: dConvs.length,
            demosBooked: dConvs.filter((cv) => cv.eventType === "demo_booked").length,
            latestSnapshot: dSnap,
            events: dEvents,
          };
        })
        .filter((x): x is EnrichedDeal => x !== null);
    }

    const store = readLocalStore();
    const filtered = campaignId
      ? store.deals.filter((d) => d.campaignId === campaignId)
      : store.deals;

    return filtered
      .map((d): EnrichedDeal | null => {
        const v = store.voices.find((x) => x.id === d.voiceId);
        const c = store.campaigns.find((x) => x.id === d.campaignId);
        if (!v || !c) return null;
        const dClicks = store.linkClicks.filter((cl) => cl.dealId === d.id && !cl.isBot);
        const dConvs = store.conversionEvents.filter((cv) => cv.dealId === d.id);
        const dSnaps = store.videoSnapshots
          .filter((s) => s.dealId === d.id)
          .sort((a, b) => new Date(b.capturedAt).getTime() - new Date(a.capturedAt).getTime());
        const dEvents = store.dealEvents
          .filter((ev) => ev.dealId === d.id)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        return {
          ...d,
          voice: v,
          campaign: c,
          verifiedClicks: dClicks.length,
          conversionsCount: dConvs.length,
          demosBooked: dConvs.filter((cv) => cv.eventType === "demo_booked").length,
          latestSnapshot: dSnaps[0] ?? null,
          events: dEvents,
        };
      })
      .filter((x): x is EnrichedDeal => x !== null)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  },

  async getDealByToken(token: string): Promise<EnrichedDeal | null> {
    const all = await this.listDeals();
    return all.find((d) => d.magicToken === token) ?? null;
  },

  async getDealByTrackingCode(code: string): Promise<EnrichedDeal | null> {
    const all = await this.listDeals();
    return all.find((d) => d.trackingCode.toLowerCase() === code.toLowerCase()) ?? null;
  },

  async getDealByMentionCode(code: string): Promise<EnrichedDeal | null> {
    const all = await this.listDeals();
    return all.find((d) => d.mentionCode.toLowerCase() === code.toLowerCase()) ?? null;
  },

  async createDeal(input: Omit<DealRecord, "createdAt" | "updatedAt">): Promise<DealRecord> {
    const db = await getActiveDb();
    const now = new Date();
    if (db) {
      const [inserted] = await db
        .insert(deals)
        .values({ ...input, createdAt: now, updatedAt: now })
        .returning();
      return inserted;
    }
    const store = readLocalStore();
    const record: DealRecord = { ...input, createdAt: now, updatedAt: now };
    store.deals.unshift(record);
    writeLocalStore(store);
    return record;
  },

  async updateDeal(id: string, patch: Partial<DealRecord>): Promise<DealRecord | null> {
    const db = await getActiveDb();
    const now = new Date();
    if (db) {
      const [updated] = await db
        .update(deals)
        .set({ ...patch, updatedAt: now })
        .where(eq(deals.id, id))
        .returning();
      return updated ?? null;
    }
    const store = readLocalStore();
    const idx = store.deals.findIndex((d) => d.id === id);
    if (idx < 0) return null;
    store.deals[idx] = { ...store.deals[idx], ...patch, updatedAt: now };
    writeLocalStore(store);
    return store.deals[idx];
  },

  async addDealEvent(input: {
    dealId: string;
    actor: string;
    eventType: string;
    summary: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    const db = await getActiveDb();
    if (db) {
      await db.insert(dealEvents).values({
        dealId: input.dealId,
        actor: input.actor,
        eventType: input.eventType,
        summary: input.summary,
        metadata: input.metadata ?? null,
      });
      return;
    }
    const store = readLocalStore();
    const nextId = (store.dealEvents.reduce((m, e) => Math.max(m, e.id), 0) || 0) + 1;
    store.dealEvents.unshift({
      id: nextId,
      dealId: input.dealId,
      actor: input.actor,
      eventType: input.eventType,
      summary: input.summary,
      metadata: input.metadata ?? null,
      createdAt: new Date(),
    });
    writeLocalStore(store);
  },

  async recordClick(input: {
    dealId: string;
    trackingCode: string;
    referrer: string | null;
    userAgent: string | null;
    ipHash: string | null;
    isBot: boolean;
  }): Promise<void> {
    const db = await getActiveDb();
    if (db) {
      await db.insert(linkClicks).values(input);
      return;
    }
    const store = readLocalStore();
    const nextId = (store.linkClicks.reduce((m, e) => Math.max(m, e.id), 0) || 0) + 1;
    store.linkClicks.push({ id: nextId, ...input, createdAt: new Date() });
    writeLocalStore(store);
  },

  async recordConversion(input: {
    dealId: string;
    eventType: string;
    source: string;
    valueCents?: number;
    notes?: string;
  }): Promise<ConversionEventRecord> {
    const db = await getActiveDb();
    if (db) {
      const [inserted] = await db
        .insert(conversionEvents)
        .values({
          dealId: input.dealId,
          eventType: input.eventType,
          source: input.source,
          valueCents: input.valueCents ?? 0,
          notes: input.notes ?? null,
        })
        .returning();
      return inserted;
    }
    const store = readLocalStore();
    const nextId = (store.conversionEvents.reduce((m, e) => Math.max(m, e.id), 0) || 0) + 1;
    const record: ConversionEventRecord = {
      id: nextId,
      dealId: input.dealId,
      eventType: input.eventType,
      source: input.source,
      valueCents: input.valueCents ?? 0,
      notes: input.notes ?? null,
      createdAt: new Date(),
    };
    store.conversionEvents.unshift(record);
    writeLocalStore(store);
    return record;
  },

  async addVideoSnapshot(
    input: Omit<VideoSnapshotRecord, "id" | "capturedAt">
  ): Promise<VideoSnapshotRecord> {
    const db = await getActiveDb();
    if (db) {
      const [inserted] = await db.insert(videoSnapshots).values(input).returning();
      return inserted;
    }
    const store = readLocalStore();
    const nextId = (store.videoSnapshots.reduce((m, e) => Math.max(m, e.id), 0) || 0) + 1;
    const record: VideoSnapshotRecord = { id: nextId, ...input, capturedAt: new Date() };
    store.videoSnapshots.unshift(record);
    writeLocalStore(store);
    return record;
  },

  async listConversions(dealId?: string): Promise<ConversionEventRecord[]> {
    const db = await getActiveDb();
    if (db) {
      return dealId
        ? db
            .select()
            .from(conversionEvents)
            .where(eq(conversionEvents.dealId, dealId))
            .orderBy(desc(conversionEvents.createdAt))
        : db.select().from(conversionEvents).orderBy(desc(conversionEvents.createdAt));
    }
    const store = readLocalStore();
    return dealId
      ? store.conversionEvents.filter((c) => c.dealId === dealId)
      : store.conversionEvents;
  },

  async createLead(input: Omit<LeadRecord, "createdAt">): Promise<LeadRecord> {
    const db = await getActiveDb();
    if (db) {
      const [inserted] = await db.insert(leads).values(input).returning();
      return inserted;
    }
    const store = readLocalStore();
    const record: LeadRecord = { ...input, createdAt: new Date() };
    store.leads.unshift(record);
    writeLocalStore(store);
    return record;
  },

  async listLeads(): Promise<LeadRecord[]> {
    const db = await getActiveDb();
    if (db) {
      return db.select().from(leads).orderBy(desc(leads.createdAt));
    }
    return readLocalStore().leads;
  },
};
