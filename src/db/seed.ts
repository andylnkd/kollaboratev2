import { getDb } from "./index";
import {
  campaigns,
  voices,
  deals,
  dealEvents,
  linkClicks,
  conversionEvents,
  videoSnapshots,
} from "./schema";
import { createSeedStoreData } from "./seed-data";

async function seedPostgres() {
  const db = getDb();
  if (!db) {
    console.error("DATABASE_URL is not set. Set DATABASE_URL to seed PostgreSQL.");
    process.exit(1);
  }

  const data = createSeedStoreData();
  console.log("Seeding Kollaborate v2 PostgreSQL database...");

  for (const c of data.campaigns) {
    await db.insert(campaigns).values(c).onConflictDoNothing();
  }
  for (const v of data.voices) {
    await db.insert(voices).values(v).onConflictDoNothing();
  }
  for (const d of data.deals) {
    await db.insert(deals).values(d).onConflictDoNothing();
  }
  for (const ev of data.dealEvents) {
    await db
      .insert(dealEvents)
      .values({
        dealId: ev.dealId,
        actor: ev.actor,
        eventType: ev.eventType,
        summary: ev.summary,
        metadata: ev.metadata,
        createdAt: ev.createdAt,
      })
      .onConflictDoNothing();
  }
  for (const cl of data.linkClicks) {
    await db
      .insert(linkClicks)
      .values({
        dealId: cl.dealId,
        trackingCode: cl.trackingCode,
        referrer: cl.referrer,
        userAgent: cl.userAgent,
        ipHash: cl.ipHash,
        isBot: cl.isBot,
        createdAt: cl.createdAt,
      })
      .onConflictDoNothing();
  }
  for (const cv of data.conversionEvents) {
    await db
      .insert(conversionEvents)
      .values({
        dealId: cv.dealId,
        eventType: cv.eventType,
        source: cv.source,
        valueCents: cv.valueCents,
        notes: cv.notes,
        createdAt: cv.createdAt,
      })
      .onConflictDoNothing();
  }
  for (const snap of data.videoSnapshots) {
    await db
      .insert(videoSnapshots)
      .values({
        dealId: snap.dealId,
        videoId: snap.videoId,
        viewCount: snap.viewCount,
        likeCount: snap.likeCount,
        commentCount: snap.commentCount,
        linkPresent: snap.linkPresent,
        buyerQuestions: snap.buyerQuestions,
        capturedAt: snap.capturedAt,
      })
      .onConflictDoNothing();
  }

  console.log("Seed complete.");
  process.exit(0);
}

seedPostgres().catch((err) => {
  console.error(err);
  process.exit(1);
});
