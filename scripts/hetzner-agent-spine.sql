-- Idempotent Hetzner PostgreSQL migration for Kollaborate v2 Agent Spine
-- Run on Hetzner as postgres:
--   sudo -u postgres psql -d kollaborate -f /opt/kollaboratev2/scripts/hetzner-agent-spine.sql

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

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.agent_runs,
  public.approval_queue,
  public.decision_events
TO kollaborate_app;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO kollaborate_app;
