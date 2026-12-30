# Kollaborate — Company Roadmap (Agentic Discovery Machine → Automated Revenue Engine)

> **Company Mission:** Build a **truly agentic, deterministic-first, low-cost commercial discovery & distribution company** — not a headcount-heavy agency. Systematically run **macro-to-micro experiments** across underserved markets where traditional agencies fail (starting with Industrial Automation, cycling through specialized high-LTV B2B, trades, and services like hardwood flooring or early childhood speech therapy, and leaving crowded DTC e-commerce for last), with **deterministic MCP loops + decision models** doing 95% of execution and **humans purely at high-stakes decision, QA, and email gates**.
>
> *Infrastructure (Hetzner, Cloudflare, Drizzle, Pi, etc.) is an interchangeable implementation detail — every milestone below is anchored to **unit economics, cost discipline, experiment velocity, and revenue capture**.*

---

## Stage 0 — Security, 3-Persona Separation & Live Brand Front Door *(Completed / Wrapping Up)*

*Make the live platform secure, uncluttered, and strictly separated by persona before turning on autonomous agent loops.*

- [x] **0.1a Clerk Auth & Operator Lock-Down (Live on `kollaborate.co`):** Wired live production Clerk (`clerk.kollaborate.co`), locked `/ops`, `/ops/*`, `/explore`, and `/api/explore/*` strictly behind `OPERATOR_EMAILS` (with Bearer `KOLLABORATE_API_KEY` retained for MCP/external APIs), and added `scripts/docker-entrypoint.mjs` + `scripts/hetzner-backup.sh`.
- [x] **0.2 Public Brand-Only Front Door & Branding (Live on `kollaborate.co`):** Stripped all internal clutter (`Explore 48k`, `MCP` JSON, Creator `"Represent Me"` tab, `Operator Desk`) off `/`, pulled **Strategy Preview** & **Request Your Pilot Shortlist** high on the page, elevated **Sign In / Get Started** (1-click Google OAuth), launched **Field Notes (`/blog`)**, built the scoped Brand Workspace (`/app`), and shipped the forest-green serif **K** favicon.
- [ ] **0.1b Quick Hetzner Hygiene (5 min on VPS):** Enable `scripts/hetzner-backup.sh` nightly cron, rotate DB password when convenient, and verify/restrict public port `5432`.
- [ ] **0.3 Turn On Core Live API Keys:** Add free `YOUTUBE_API_KEY`, `RESEND_API_KEY` (using existing `kollaborate.co` DNS), and a hard-capped LLM key (`OPENROUTER_API_KEY` + `LLM_DAILY_MAX_CALLS`) to `/opt/kollaboratev2/.env`.

---

## Stage 1 — Deterministic-First Agent Spine, MCP Tools & HITL Decision Console *(Weeks 2–4)*

*Commercial & Engineering Objective: Build the low-cost, reusable **Agent + Experiment Spine** so deterministic code handles 95% of discovery, enrichment, selection, and monitoring for **\$0/run**, while humans review finished packets in minutes/day.*

- [ ] **1.1 Agent-Native Data Spine (3 Permanent Postgres Tables + Hard Cost Guardrail):**
  - Add **`agent_runs`** (every autonomous run, quota/cost, duration, errors), **`approval_queue`** (universal HITL gate: `outbound_email` | `voice_qa` | `company_prospect` | `deal_exception` with raw `feature_snapshot` & `experiment_id`/`variant`), and **`decision_events`** (immutable human `approve / edit_diff / reject + reason` + downstream `replied / booked / signed` outcomes).
  - Add hard daily LLM call/spend cap (`LLM_DAILY_MAX_CALLS`) in `src/lib/llm.ts` so no loop can ever spike AI bills.
- [ ] **1.2 Deterministic MCP Tool Layer (`/api/mcp` — Callable by Cron, Internal Workers, or External Agents):**
  - **`select_daily_companies` (\$0):** Pure SQL intent-ranking across `company_master` (*Reverse-Sponsor match `+40`*, *Active Ads `+20`*, *Wellfound hiring `+15`*, *Verified live `+15`*, *active macro vertical `+10`*) + **15% exploration slice** + 30-day cooldown.
  - **`enrich_company_contacts` (\$0):** Deterministic HTTP liveness check (`company_ping_cache`) + `/about`, `/contact`, `mailto:` public email extraction + `+ Add Company` / weekly fresh-startup collectors (Show HN, Product Hunt, niche directories) to continuously grow the monetizable company DB.
  - **`discover_youtube_voices` (\$0 default, optional penny LLM on top 5–10):** YouTube Data API v3 (`search.list` + `videos.batchGetStats` + comments) → strip Shorts (`<=60s`) → B2B/niche size floors (`1.5k–250k` subs, active `<90d`) → regex buyer-intent comment scan + **Reverse-Sponsor brand extractor** (cross-matching sponsors back to `company_master`!) → deterministic v0 score → enqueue top 20–30/week into `approval_queue` (30-day refresh compliant).
  - **`draft_outreach_batch` (\$0 Template-First + Optional Cheap LLM A/B):** Pairs selected companies with 3 real approved voices + 1 verbatim viewer comment, tagged by `experiment_id` + `variant` (*Deterministic Template \$0 vs. Small LLM vs. Proof Card*), writes to `approval_queue` — **agents NEVER auto-send emails**.
  - **`run_deal_watchdog` (\$0):** Deterministic SQL + YouTube API exception scanner (unsigned contracts `>48h`, overdue drafts/publishes, live link/disclosure verification, buyer-question regex in comments) → enqueues ONLY exceptions.
- [ ] **1.3 Redesign `/ops` as a Human-in-the-Loop Decision Queue + `/ops/agents` Policy Console:**
  - **`/ops` (Decision Inbox):** Fast human review for `Emails to Review`, `Voices to QA`, and `Exceptions & Inbound Leads` with **`Approve & Execute`**, **`Edit & Send`** (captures edit diff), and **`Reject + 1-line reason`**.
  - **`/ops/agents` (Policies, Experiments & Circuit Breakers):** Configure active macro verticals, daily send caps, micro-experiment splits, view run logs & LLM spend counter, and enforce automatic **`<30%` weekly accept-rate pause**.
  - Keep `Company Atlas` (`/explore`) and `Campaigns & Deals` (`/ops/campaigns/[id]`) as clean Platform-of-Record drill-downs.

---

## Stage 2 — Macro-to-Micro Commercial Discovery Sprints & First Paid Pilots *(Weeks 5–10)*

*Commercial Objective: Prove the scientific discovery machine across multiple underserved verticals while keeping AI spend near zero. Close **3–5 paid pilots (\$5k–\$15k+ cash collected)** before scaling financial automation.*

- [ ] **2.1 Macro Sprint 1 — Industrial / Ag / Construction Automation (Incl. Customer #0):**
  - Run Customer #0 end-to-end + pitch 40 live industrial/ag/construction companies using verified YouTube practitioner shortlists.
  - Test hybrid pricing: **3-Voice Pilot Fee** vs. **Base + Pay-per-Qualified-Demo Held**.
- [ ] **2.2 Macro Sprint 2 — Underserved Specialized High-LTV Verticals (Cycling Beyond One Niche):**
  - Run rapid, low-cost 14-day sprints cycling across non-commoditized pockets ignored by agencies — e.g.:
    - **Specialized B2B Tech / DevTools / Systems Integrators**
    - **High-Ticket Regional Trades & Services** *(e.g., Hardwood Flooring / Commercial Flooring Contractors)*
    - **Specialized Health / Education Niches** *(e.g., Early Childhood Speech Therapy clinics & parent/clinician tools)*
  - **Explicit Deferral:** Keep heavily competed, agency-saturated **commodity DTC e-commerce** at the back of the queue until our automated cost curve & decision models are mature.
- [ ] **2.3 Micro Experiments Inside Every Sprint:**
  - **Cost vs. Lift:** Compare **\$0 Deterministic Templates** vs. **Cheap LLM Personalization** vs. **Frontier LLM** — ship the cheapest model that wins.
  - **Decision Gates:** Test **Send vs. Don't Send** intent cutoffs (*Reverse-Sponsor* vs. *Active Ads* vs. *Cold Directory*), plain text vs. visual proof cards, and email-only vs. multi-touch outreach.
- [ ] **2.4 Mandatory Kill / Double-Down Discipline:**
  - Pre-committed kill gate per vertical (`<3%` positive reply after 40 touches or `0` paid commitments after 5 calls → **kill/rotate immediately**).
- [ ] **2.5 Execute First Real Creator Deals (Zero-Signup Operational Rail):**
  - Close 5–10 real YouTube placements via `/d/[token]`, verify live videos & buyer comments, collect brand payments via **Stripe Invoices (ACH)**, pay creators Net-7 via ACH/Wise + W-9/W-8BEN, and measure real **“Represent Me”** opt-in rate.

---

## Stage 3 — Decision Models, Tier-2 Autonomy & Gated Creator Partner Portal *(Months 3–5)*

*Commercial Objective: Replace static v0 heuristics with trained **CPU decision models (\$0/inference)**, graduate validated micro-loops to Tier-2 autonomy, and push **Revenue per Human Hour** sharply upward toward **\$15k–\$40k MRR**.*

- [ ] **3.1 Graduate to Trained Decision Models (Zero-Token Inference on CPU):**
  - Once `decision_events` crosses **~150+ real human labels** (and graded B2B reply/booking/signed outcomes), train calibrated **LightGBM** models on stored `feature_snapshot` tables (time-split evals, NDCG@20 & precision@20 — ships *only* if it beats v0 baseline!) for:
    - **Creator Accept/Reject Ranking**
    - **B2B Send vs. Don't Send & Reply/Sign Propensity** (pooled across verticals with vertical as a feature + 10–20% exploration slice)
- [ ] **3.2 Tier-2 Autonomous Execution Within Guardrails:**
  - Let validated micro-variants execute daily throttled discovery, enrichment, follow-ups, and approved-template outreach automatically — waking humans strictly for replies, booked calls, novel verticals, legal redlines, and circuit-breaker trips.
  - Infrastructure-agnostic durable execution layer (Hetzner worker, Cloudflare Durable Objects, or Pi orchestration) feeding traces & edit diffs back into weekly evals.
- [ ] **3.3 Launch Gated Creator Partner Portal (`/creator`) & Public Rep Pages (`/rep/[handle]`):**
  - Invite-only operational portal unlocked *after* a creator completes a deal or opts into **"Represent Me"** inside `/d/[token]` (3 tabs: *My Deals & PDFs*, *My Rep Page `/rep/[handle]`*, *Payouts & Tax*) — turning deal-proven voices into a zero-CAC inbound magnet feeding our **10–15% take-rate** rail.

---

## Stage 4 — Scale Financial Rails, Multi-Client Workspaces & External MCP Monetization *(Months 6+)*

*Commercial Objective: Scale multi-vertical GMV and external data/agent monetization without adding agency headcount.*

- [ ] **4.1 Automated Financial Rails (Standardized on Stripe):**
  - **Inbound Brands:** **Stripe Billing** + **Stripe Checkout** with strict ledger separation between *Platform Fee revenue* and *Creator Pass-Through media budget*.
  - **Outbound Creator Payouts:** **Stripe Connect Express** (Separate Charges & Transfers) — 2-minute onboarding inside `/d/[token]` or `/creator`, automated split payouts upon `live_verified`, KYC upgrading our Identity Layer, and automated **1099-NEC / W-8BEN** compliance.
- [ ] **4.2 Self-Serve Brand Workspaces (Clerk Multi-Tenancy):**
  - Paying brands log into `/app` to review audited shortlists, approve deals with 1 click, monitor live demo ROI, and manage billing.
- [ ] **4.3 External MCP & Enriched Database Monetization (`api_keys` + Prepaid Credits):**
  - Monetize the continuously updated company & verified-voice intelligence externally via scoped `kb_live_...` keys on `/api/mcp` billed via **Prepaid Credit Packs + Hard Rate Limits** (protecting against runaway external agent loops).
- [ ] **4.4 Stay Ultra-Lean (2–3 Person Leverage Team Max, Only When Revenue Demands It):**
  - Cap team at **Systems & Decision-Model Architect** + **Vertical Deal Closer** + optional part-time **Quality Evaluator** — scaling revenue 5–10x without ever becoming an agency.

---

## Company-Level North Star Scorecard

| Metric | What It Proves |
|---|---|
| **Paid Pilots Closed / Month** | Real economic demand (never fooled by vanity replies or clicks) |
| **Revenue per Human Hour** | True agentic leverage (not disguised manual agency work) |
| **AI + Data COGS % of Net Revenue** | Deterministic-first cost discipline (Target: **< 5%** of net revenue) |
| **Macro Experiment Cycle Time** | Speed of commercial discovery across verticals (Target: **≤ 14 days** hypothesis → verdict) |
| **Net Gross Margin (after media + compute/AI COGS)** | Software/marketplace economics, not thin agency margins (Target: **≥ 65–75%**) |
| **Verified Demos / Leads Delivered Within 30 Days** | Retention & proof for hybrid outcome-based pricing |
| **Creator “Represent Me” Opt-In Rate** | Supply-side compounding moat (Target: **≥ 40%** of completed deals) |
