-- One-time Hetzner PostgreSQL bootstrap for Kollaborate v2
-- Run on your Hetzner server as postgres:
--   sudo -u postgres psql -d kollaborate -f /opt/kollaboratev2/scripts/hetzner-bootstrap.sql

-- 1. Speed indexes on existing 48,763-company catalog (non-destructive)
CREATE INDEX IF NOT EXISTS idx_company_master_category
  ON public.company_master (category);

CREATE INDEX IF NOT EXISTS idx_company_master_search_trgm
  ON public.company_master
  USING gin ((coalesce(name, '') || ' ' || coalesce(description, '') || ' ' || coalesce(url, '')) gin_trgm_ops);

-- 2. Clean Kollaborate v2 operational tables (none collide with existing tables)
CREATE TABLE IF NOT EXISTS public.campaigns (
  id text PRIMARY KEY,
  client_token text NOT NULL UNIQUE,
  company_id integer,
  brand_name text NOT NULL,
  brand_url text NOT NULL,
  industry text NOT NULL,
  product_summary text NOT NULL,
  target_buyer text NOT NULL,
  pitch_style text NOT NULL,
  cta_goal text NOT NULL,
  do_say jsonb NOT NULL DEFAULT '[]'::jsonb,
  never_say jsonb NOT NULL DEFAULT '[]'::jsonb,
  budget_cents integer NOT NULL DEFAULT 500000,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS company_id integer;
CREATE INDEX IF NOT EXISTS campaigns_company_idx ON public.campaigns (company_id);

CREATE TABLE IF NOT EXISTS public.company_ping_cache (
  company_id integer PRIMARY KEY,
  url text NOT NULL,
  is_live boolean NOT NULL DEFAULT false,
  status_code integer,
  status_label text NOT NULL DEFAULT 'Offline',
  final_url text,
  page_title text,
  latency_ms integer NOT NULL DEFAULT 0,
  checked_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.voices (
  id text PRIMARY KEY,
  name text NOT NULL,
  handle text NOT NULL,
  platform text NOT NULL DEFAULT 'youtube',
  channel_url text NOT NULL,
  channel_id text,
  contact_email text,
  linkedin_url text,
  niche text NOT NULL,
  subscriber_count integer NOT NULL DEFAULT 0,
  avg_views integer NOT NULL DEFAULT 0,
  buyer_density_score integer NOT NULL DEFAULT 0,
  authenticity_score integer NOT NULL DEFAULT 0,
  verification_status text NOT NULL DEFAULT 'audited',
  ownership_proof text,
  legal_name text,
  entity_name text,
  represent_me_enabled boolean NOT NULL DEFAULT false,
  floor_rate_cents integer,
  audit_metrics jsonb,
  completed_deals_count integer NOT NULL DEFAULT 0,
  on_time_rate_pct integer NOT NULL DEFAULT 100,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.deals (
  id text PRIMARY KEY,
  campaign_id text NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  voice_id text NOT NULL REFERENCES public.voices(id) ON DELETE CASCADE,
  magic_token text NOT NULL UNIQUE,
  stage text NOT NULL DEFAULT 'vetted',
  client_approval text NOT NULL DEFAULT 'pending',
  fit_summary text NOT NULL,
  outreach_subject text NOT NULL,
  outreach_email_draft text NOT NULL,
  native_talking_points jsonb NOT NULL DEFAULT '[]'::jsonb,
  contract_terms jsonb NOT NULL,
  contract_body text NOT NULL,
  otp_code_hash text,
  otp_expires_at timestamptz,
  otp_verified_at timestamptz,
  signer_audit jsonb,
  counter_offer_note text,
  draft_submission_url text,
  draft_notes text,
  factual_review_status text NOT NULL DEFAULT 'not_submitted',
  factual_review_notes text,
  live_video_url text,
  live_video_id text,
  link_verified_in_description boolean NOT NULL DEFAULT false,
  tracking_code text NOT NULL UNIQUE,
  destination_url text NOT NULL,
  mention_code text NOT NULL,
  last_touch_at timestamptz NOT NULL DEFAULT now(),
  next_follow_up_at timestamptz,
  follow_up_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS deals_campaign_idx ON public.deals (campaign_id);
CREATE INDEX IF NOT EXISTS deals_magic_token_idx ON public.deals (magic_token);

CREATE TABLE IF NOT EXISTS public.deal_events (
  id serial PRIMARY KEY,
  deal_id text NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  actor text NOT NULL,
  event_type text NOT NULL,
  summary text NOT NULL,
  metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.link_clicks (
  id serial PRIMARY KEY,
  deal_id text NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  tracking_code text NOT NULL,
  referrer text,
  user_agent text,
  ip_hash text,
  is_bot boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS link_clicks_deal_idx ON public.link_clicks (deal_id);

CREATE TABLE IF NOT EXISTS public.conversion_events (
  id serial PRIMARY KEY,
  deal_id text NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  source text NOT NULL,
  value_cents integer NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS conversion_events_deal_idx ON public.conversion_events (deal_id);

CREATE TABLE IF NOT EXISTS public.video_snapshots (
  id serial PRIMARY KEY,
  deal_id text NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  video_id text NOT NULL,
  view_count integer NOT NULL DEFAULT 0,
  like_count integer NOT NULL DEFAULT 0,
  comment_count integer NOT NULL DEFAULT 0,
  link_present boolean NOT NULL DEFAULT false,
  buyer_questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  captured_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS video_snapshots_deal_idx ON public.video_snapshots (deal_id);

CREATE TABLE IF NOT EXISTS public.leads (
  id text PRIMARY KEY,
  type text NOT NULL,
  name text NOT NULL,
  email text NOT NULL,
  url text NOT NULL,
  company_or_channel text,
  budget_or_rate text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.agent_runs (
  id text PRIMARY KEY,
  agent_name text NOT NULL,
  vertical text NOT NULL,
  experiment_id text NOT NULL,
  model_tier text NOT NULL DEFAULT 'deterministic',
  trigger text NOT NULL DEFAULT 'manual',
  status text NOT NULL DEFAULT 'completed',
  items_processed integer NOT NULL DEFAULT 0,
  items_enqueued integer NOT NULL DEFAULT 0,
  est_cost_usd_cents integer NOT NULL DEFAULT 0,
  summary text NOT NULL DEFAULT '',
  metadata_json jsonb,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

CREATE INDEX IF NOT EXISTS agent_runs_name_idx ON public.agent_runs (agent_name);

CREATE TABLE IF NOT EXISTS public.approval_queue (
  id text PRIMARY KEY,
  agent_run_id text,
  item_type text NOT NULL,
  vertical text NOT NULL,
  experiment_id text NOT NULL,
  policy_version text NOT NULL DEFAULT 'deterministic_v0',
  model_tier text NOT NULL DEFAULT 'deterministic',
  score integer NOT NULL DEFAULT 50,
  title text NOT NULL,
  subtitle text NOT NULL DEFAULT '',
  target_ref text NOT NULL,
  evidence_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  feature_snapshot_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  proposed_payload_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending',
  resolved_payload_json jsonb,
  rejection_reason text,
  outcome_stage text NOT NULL DEFAULT 'none',
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

CREATE INDEX IF NOT EXISTS approval_queue_status_idx ON public.approval_queue (status);
CREATE INDEX IF NOT EXISTS approval_queue_type_idx ON public.approval_queue (item_type);
CREATE INDEX IF NOT EXISTS approval_queue_target_idx ON public.approval_queue (target_ref);

CREATE TABLE IF NOT EXISTS public.decision_events (
  id serial PRIMARY KEY,
  approval_id text NOT NULL,
  item_type text NOT NULL,
  vertical text NOT NULL,
  experiment_id text NOT NULL,
  policy_version text NOT NULL,
  decision text NOT NULL,
  human_edit_diff_json jsonb,
  rejection_reason text,
  outcome_stage text NOT NULL DEFAULT 'none',
  actor_email text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS decision_events_approval_idx ON public.decision_events (approval_id);
CREATE INDEX IF NOT EXISTS decision_events_type_idx ON public.decision_events (item_type);

-- 3. Grant kollaborate_app full CRUD on v2 tables (keeping company_master safely read-only)
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.campaigns,
  public.company_ping_cache,
  public.voices,
  public.deals,
  public.deal_events,
  public.link_clicks,
  public.conversion_events,
  public.video_snapshots,
  public.leads,
  public.agent_runs,
  public.approval_queue,
  public.decision_events
TO kollaborate_app;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO kollaborate_app;
