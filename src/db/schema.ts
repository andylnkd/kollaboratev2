import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  serial,
  index,
} from "drizzle-orm/pg-core";

export interface CommentEvidence {
  author: string;
  text: string;
  videoTitle: string;
  signal: string;
}

export interface AuditMetrics {
  subscribers: number;
  avgViews: number;
  videoCount: number;
  engagementRatePct: number;
  viewsToSubRatio: number;
  transcriptsAnalyzed: number;
  commentsAnalyzed: number;
  humanAuthenticityScore: number;
  buyerDensityScore: number;
  buyerSummary: string;
  redFlags: string[];
  greenFlags: string[];
  sampleComments: CommentEvidence[];
  recentTopics: string[];
}

export interface ContractTerms {
  deliverableFormat: string;
  deliverableDetails: string;
  publishDeadline: string;
  minimumLiveMonths: number;
  factualReviewHours: number;
  usageRightsGranted: boolean;
  usageRightsScope: string;
  ftcDisclosureRequired: boolean;
  baseFeeCents: number;
  performanceBonusCents: number;
  performanceMetric: string;
  paymentTerms: string;
  brandLegalName: string;
  brandContactEmail: string;
}

export interface SignerAuditTrail {
  legalName: string;
  entityName?: string;
  email: string;
  billingAddress: string;
  signatureText: string;
  signatureMode: "typed" | "drawn";
  signatureDataUrl?: string;
  otpVerifiedAt: string;
  signedAt: string;
  ipAddress: string;
  userAgent: string;
  documentSha256: string;
}

export type DealStage =
  | "vetted"
  | "pitched"
  | "negotiating"
  | "contract_sent"
  | "signed"
  | "draft_review"
  | "scheduled"
  | "live_verified"
  | "paid";

export const campaigns = pgTable(
  "campaigns",
  {
    id: text("id").primaryKey(),
    clientToken: text("client_token").notNull().unique(),
    companyId: integer("company_id"),
    brandName: text("brand_name").notNull(),
    brandUrl: text("brand_url").notNull(),
    industry: text("industry").notNull(),
    productSummary: text("product_summary").notNull(),
    targetBuyer: text("target_buyer").notNull(),
    pitchStyle: text("pitch_style").notNull(),
    ctaGoal: text("cta_goal").notNull(),
    doSay: jsonb("do_say").$type<string[]>().notNull().default([]),
    neverSay: jsonb("never_say").$type<string[]>().notNull().default([]),
    budgetCents: integer("budget_cents").notNull().default(500000),
    status: text("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("campaigns_company_idx").on(table.companyId)]
);

export const companyPingCache = pgTable("company_ping_cache", {
  companyId: integer("company_id").primaryKey(),
  url: text("url").notNull(),
  isLive: boolean("is_live").notNull().default(false),
  statusCode: integer("status_code"),
  statusLabel: text("status_label").notNull().default("Offline"),
  finalUrl: text("final_url"),
  pageTitle: text("page_title"),
  latencyMs: integer("latency_ms").notNull().default(0),
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
});

export const voices = pgTable("voices", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  handle: text("handle").notNull(),
  platform: text("platform").notNull().default("youtube"), // youtube | newsletter | podcast | linkedin
  channelUrl: text("channel_url").notNull(),
  channelId: text("channel_id"),
  contactEmail: text("contact_email"),
  linkedinUrl: text("linkedin_url"),
  niche: text("niche").notNull(),
  subscriberCount: integer("subscriber_count").notNull().default(0),
  avgViews: integer("avg_views").notNull().default(0),
  buyerDensityScore: integer("buyer_density_score").notNull().default(0),
  authenticityScore: integer("authenticity_score").notNull().default(0),
  verificationStatus: text("verification_status").notNull().default("audited"), // unverified | audited | ownership_verified | accredited
  ownershipProof: text("ownership_proof"),
  legalName: text("legal_name"),
  entityName: text("entity_name"),
  representMeEnabled: boolean("represent_me_enabled").notNull().default(false),
  floorRateCents: integer("floor_rate_cents"),
  auditMetrics: jsonb("audit_metrics").$type<AuditMetrics | null>(),
  completedDealsCount: integer("completed_deals_count").notNull().default(0),
  onTimeRatePct: integer("on_time_rate_pct").notNull().default(100),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const deals = pgTable(
  "deals",
  {
    id: text("id").primaryKey(),
    campaignId: text("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    voiceId: text("voice_id")
      .notNull()
      .references(() => voices.id, { onDelete: "cascade" }),
    magicToken: text("magic_token").notNull().unique(),
    stage: text("stage").$type<DealStage>().notNull().default("vetted"),
    clientApproval: text("client_approval").notNull().default("pending"), // pending | approved | skipped
    fitSummary: text("fit_summary").notNull(),
    outreachSubject: text("outreach_subject").notNull(),
    outreachEmailDraft: text("outreach_email_draft").notNull(),
    nativeTalkingPoints: jsonb("native_talking_points").$type<string[]>().notNull().default([]),
    contractTerms: jsonb("contract_terms").$type<ContractTerms>().notNull(),
    contractBody: text("contract_body").notNull(),
    otpCodeHash: text("otp_code_hash"),
    otpExpiresAt: timestamp("otp_expires_at", { withTimezone: true }),
    otpVerifiedAt: timestamp("otp_verified_at", { withTimezone: true }),
    signerAudit: jsonb("signer_audit").$type<SignerAuditTrail | null>(),
    counterOfferNote: text("counter_offer_note"),
    draftSubmissionUrl: text("draft_submission_url"),
    draftNotes: text("draft_notes"),
    factualReviewStatus: text("factual_review_status").notNull().default("not_submitted"), // not_submitted | pending | approved | changes_requested
    factualReviewNotes: text("factual_review_notes"),
    liveVideoUrl: text("live_video_url"),
    liveVideoId: text("live_video_id"),
    linkVerifiedInDescription: boolean("link_verified_in_description").notNull().default(false),
    trackingCode: text("tracking_code").notNull().unique(),
    destinationUrl: text("destination_url").notNull(),
    mentionCode: text("mention_code").notNull(),
    lastTouchAt: timestamp("last_touch_at", { withTimezone: true }).notNull().defaultNow(),
    nextFollowUpAt: timestamp("next_follow_up_at", { withTimezone: true }),
    followUpNote: text("follow_up_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("deals_campaign_idx").on(table.campaignId),
    index("deals_magic_token_idx").on(table.magicToken),
  ]
);

export const dealEvents = pgTable("deal_events", {
  id: serial("id").primaryKey(),
  dealId: text("deal_id")
    .notNull()
    .references(() => deals.id, { onDelete: "cascade" }),
  actor: text("actor").notNull(), // operator | voice | client | system | mcp
  eventType: text("event_type").notNull(),
  summary: text("summary").notNull(),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const linkClicks = pgTable(
  "link_clicks",
  {
    id: serial("id").primaryKey(),
    dealId: text("deal_id")
      .notNull()
      .references(() => deals.id, { onDelete: "cascade" }),
    trackingCode: text("tracking_code").notNull(),
    referrer: text("referrer"),
    userAgent: text("user_agent"),
    ipHash: text("ip_hash"),
    isBot: boolean("is_bot").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("link_clicks_deal_idx").on(table.dealId)]
);

export const conversionEvents = pgTable(
  "conversion_events",
  {
    id: serial("id").primaryKey(),
    dealId: text("deal_id")
      .notNull()
      .references(() => deals.id, { onDelete: "cascade" }),
    eventType: text("event_type").notNull(), // lead | demo_booked | trial | revenue
    source: text("source").notNull(), // cal.com | calendly | hubspot | mention_code | manual
    valueCents: integer("value_cents").notNull().default(0),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("conversion_events_deal_idx").on(table.dealId)]
);

export const videoSnapshots = pgTable(
  "video_snapshots",
  {
    id: serial("id").primaryKey(),
    dealId: text("deal_id")
      .notNull()
      .references(() => deals.id, { onDelete: "cascade" }),
    videoId: text("video_id").notNull(),
    viewCount: integer("view_count").notNull().default(0),
    likeCount: integer("like_count").notNull().default(0),
    commentCount: integer("comment_count").notNull().default(0),
    linkPresent: boolean("link_present").notNull().default(false),
    buyerQuestions: jsonb("buyer_questions").$type<CommentEvidence[]>().notNull().default([]),
    capturedAt: timestamp("captured_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("video_snapshots_deal_idx").on(table.dealId)]
);

export const leads = pgTable("leads", {
  id: text("id").primaryKey(),
  type: text("type").notNull(), // brand | voice_represent_me
  name: text("name").notNull(),
  email: text("email").notNull(),
  url: text("url").notNull(),
  companyOrChannel: text("company_or_channel"),
  budgetOrRate: text("budget_or_rate"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type AgentName =
  | "select_daily_companies"
  | "discover_youtube_voices"
  | "draft_brand_outreach"
  | "run_deal_watchdog";

export type ApprovalItemType =
  | "outbound_email"
  | "voice_qa"
  | "company_prospect"
  | "deal_exception";

export type ApprovalStatus =
  | "pending"
  | "approved"
  | "edited_approved"
  | "rejected"
  | "executed";

export type OutcomeStage = "none" | "sent" | "replied" | "meeting_booked" | "pilot_signed";

export const agentRuns = pgTable(
  "agent_runs",
  {
    id: text("id").primaryKey(),
    agentName: text("agent_name").$type<AgentName>().notNull(),
    vertical: text("vertical").notNull(),
    experimentId: text("experiment_id").notNull(),
    modelTier: text("model_tier").notNull().default("deterministic"), // deterministic | fast_open | reasoning
    trigger: text("trigger").notNull().default("manual"), // manual | mcp | cron
    status: text("status").notNull().default("completed"), // running | completed | paused_circuit_breaker | failed
    itemsProcessed: integer("items_processed").notNull().default(0),
    itemsEnqueued: integer("items_enqueued").notNull().default(0),
    estCostUsdCents: integer("est_cost_usd_cents").notNull().default(0),
    summary: text("summary").notNull().default(""),
    metadataJson: jsonb("metadata_json").$type<Record<string, unknown>>(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [index("agent_runs_name_idx").on(table.agentName)]
);

export const approvalQueue = pgTable(
  "approval_queue",
  {
    id: text("id").primaryKey(),
    agentRunId: text("agent_run_id"),
    itemType: text("item_type").$type<ApprovalItemType>().notNull(),
    vertical: text("vertical").notNull(),
    experimentId: text("experiment_id").notNull(),
    policyVersion: text("policy_version").notNull().default("deterministic_v0"),
    modelTier: text("model_tier").notNull().default("deterministic"),
    score: integer("score").notNull().default(50),
    title: text("title").notNull(),
    subtitle: text("subtitle").notNull().default(""),
    targetRef: text("target_ref").notNull(),
    evidenceJson: jsonb("evidence_json").$type<Record<string, unknown>>().notNull().default({}),
    featureSnapshotJson: jsonb("feature_snapshot_json")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    proposedPayloadJson: jsonb("proposed_payload_json")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    status: text("status").$type<ApprovalStatus>().notNull().default("pending"),
    resolvedPayloadJson: jsonb("resolved_payload_json").$type<Record<string, unknown> | null>(),
    rejectionReason: text("rejection_reason"),
    outcomeStage: text("outcome_stage").$type<OutcomeStage>().notNull().default("none"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (table) => [
    index("approval_queue_status_idx").on(table.status),
    index("approval_queue_type_idx").on(table.itemType),
    index("approval_queue_target_idx").on(table.targetRef),
  ]
);

export const decisionEvents = pgTable(
  "decision_events",
  {
    id: serial("id").primaryKey(),
    approvalId: text("approval_id").notNull(),
    itemType: text("item_type").$type<ApprovalItemType>().notNull(),
    vertical: text("vertical").notNull(),
    experimentId: text("experiment_id").notNull(),
    policyVersion: text("policy_version").notNull(),
    decision: text("decision").notNull(), // approved | edited_approved | rejected
    humanEditDiffJson: jsonb("human_edit_diff_json").$type<Record<string, unknown> | null>(),
    rejectionReason: text("rejection_reason"),
    outcomeStage: text("outcome_stage").$type<OutcomeStage>().notNull().default("none"),
    actorEmail: text("actor_email"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("decision_events_approval_idx").on(table.approvalId),
    index("decision_events_type_idx").on(table.itemType),
  ]
);

export type CampaignRecord = typeof campaigns.$inferSelect;
export type VoiceRecord = typeof voices.$inferSelect;
export type DealRecord = typeof deals.$inferSelect;
export type DealEventRecord = typeof dealEvents.$inferSelect;
export type LinkClickRecord = typeof linkClicks.$inferSelect;
export type ConversionEventRecord = typeof conversionEvents.$inferSelect;
export type VideoSnapshotRecord = typeof videoSnapshots.$inferSelect;
export type LeadRecord = typeof leads.$inferSelect;
export type AgentRunRecord = typeof agentRuns.$inferSelect;
export type ApprovalQueueRecord = typeof approvalQueue.$inferSelect;
export type DecisionEventRecord = typeof decisionEvents.$inferSelect;
