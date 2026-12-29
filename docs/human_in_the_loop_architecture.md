# Kollaborate v2 — Systems Design: Humans, Agents, Harness Telemetry & Lean Org Architecture

> **Core Thesis:** The goal is **not** “humans everywhere” (which destroys leverage) and **not** “zero humans” (which breaks trust, security, and taste). The goal is designing a clear **Autonomy Boundary** where AI handles ~85–90% of execution, humans focus exclusively on high-judgment/high-trust decisions and exceptions, and **every human intervention generates structured training signal** that makes the system smarter next week.

---

## 1. The 3-Tier Autonomy Matrix (What Humans Should—and Shouldn’t—Touch)

Treating every task as “human-in-the-loop” turns a founder into a bottleneck approving 200 routine actions a day. Every workflow in Kollaborate belongs in one of three explicit tiers:

| Tier | Mode | What Belongs Here in Kollaborate | Why |
|---|---|---|---|
| **Tier 1: Fully Autonomous** | Zero human touch | Fresh company ingestion (Show HN, PH, YC), `company_ping_cache` liveness sweeps, YouTube Data API stats/comments/transcript ingestion, baseline Buyer-Density scoring, `/go/[code]` click logging & bot filtering, Day-1/7/30 YouTube view snapshots, description link checks, 1-page PDF contract generation, scheduled reminder triggers | High frequency, low blast radius, fully reversible, deterministic or easily verifiable |
| **Tier 2: Human-on-the-Loop** | Autonomous within guardrails; **escalate exceptions only** | Outbound SDR sends *once a variant is validated* (human reviews first 20–30 sends of a new experiment → then agent runs within strict daily caps and escalates only replies/bounces); routine creator negotiation within floor/ceiling rates & standard clauses; 48h factual review pre-screened by AI against `Do Say / Never Say` guardrails (surfacing only risky claims for a 30-second human spot check) | Preserves 10x leverage while preventing reputational or compliance damage |
| **Tier 3: Human-in-the-Loop** | Explicit human judgment required | **High-LTV founder sales calls** (\$3k–\$25k campaigns); **domain taste & pitch calibration** (what sounds authentic vs. cringe to a chemical plant reliability director); **non-standard legal redlines** (exclusivity, IP, indemnity, OSHA/regulatory claims); **disputes & payout holds**; **defining objectives & interpreting GTM experiments** | High stakes, irreversible trust impact, nuanced human persuasion, or shifting strategic goals |

```mermaid
flowchart TB
    Event["Incoming Event (New Startup / YouTube Upload / Email Reply / Draft Cut)"] --> Guard{"Deterministic & Within Guardrails?"}
    Guard -->|"Yes (Tier 1 & Validated Tier 2)"| Auto["Autonomous Agent Executes + Logs Trace"]
    Guard -->|"Exception / Low Confidence / High Stakes (Tier 3)"| Human["Human Decision Cockpit (Approve / Edit / Reject)"]
    Human -->|"Captures Edit Diff + Reasoning"| Eval["Feedback & Eval Store (Improves Prompts & Scoring)"]
    Auto --> Outcome["Real-World Outcome (Reply / Signed / Views / Demos)"]
    Outcome --> Eval
```

---

## 2. The Changing Role of Engineers — And Where “Engineers Are Obsolete” Breaks Down

What AI *actually* commoditized (as we proved today) is **implementation throughput**: UI scaffolding, CRUD routes, Drizzle schemas, Dockerfiles, and standard third-party glue. A 2-engineer, 6-week MVP now takes hours.

### Where the “No Engineers Needed” Assumption Breaks Down Hard
Even in our single build session today, four real production failures occurred that illustrate why **systems engineering judgment is not obsolete**:
1. **Subtle Infra & Boundary Failures:** Docker Compose’s `env_file:` passing literal `"` quotes into `DATABASE_URL` (breaking Postgres SCRAM auth); a missing `pg.Pool.on('error')` listener silently crashing Node on remote TCP idle drops; Namecheap’s hidden `URL Redirect Record` poisoning Let’s Encrypt ACME validation; unindexed sequential scans on 48k rows. AI fixes these quickly *once spotted*, but someone with deep systems intuition has to **recognize the failure mode** and verify invariants end-to-end.
2. **Adversarial Security & Financial Correctness:** Once real money moves (Stripe Connect payouts, prepaid MCP credits, external `api_keys`), attackers probe race conditions (double payouts), SSRF, webhook spoofing, and **indirect prompt injection** — e.g., a scraped website or YouTube comment containing hidden instructions attempting to hijack an autonomous SDR or payout agent. You cannot delegate security architecture blindly to an LLM.
3. **Stochastic Failure Modes & Silent Drift:** Traditional code fails loudly with stack traces. Agentic systems fail **quietly and persuasively** — hallucinating a buyer quote, citing an inaccurate chemical safety claim, or sending slightly off-tone emails that quietly tank reply rates from 12% to 1%.
4. **System Coherence Over Time:** AI excels at local feature additions and struggles with global simplification. Without a strong technical governor enforcing clean boundaries, an AI-built codebase accretes bloated abstractions and contradictory state fast.

### What the Human Engineer Evolves Into: **Systems Governor & Eval Architect**
Instead of spending 80% of their week typing JSX and CRUD endpoints, the modern engineer spends their time on:
- **Invariants & Security Boundaries:** Auth, least-privilege DB roles, idempotent payment ledgers, prompt-injection sanitization, rate limits, backups.
- **Data & Feedback-Loop Architecture:** Designing how state transitions, human edits, and real-world outcomes feed back into matching and outreach.
- **Evaluation Engineering:** Building golden datasets, automated regression evals, and drift monitors so prompt/model upgrades demonstrably improve conversion rather than silently degrading quality.
- **Cost & Latency Economics:** Tiered model routing, caching, indexing, and unit-cost governance.

---

## 3. Remaining Platform Gaps: Automation Problems vs. Human Expertise Problems

| Gap | Category | Why It Matters & How to Solve It |
|---|---|---|
| **Auth, multi-tenancy, off-box backups, error alerting (Sentry)** | Pure Engineering | Standard production hardening (Phase 1) — zero ongoing human toil once built. |
| **Durable background execution** (throttled sweeps, follow-up timers, retry queues) | Pure Engineering | Next.js request handlers can’t hold multi-day state; needs a durable worker/actor layer (see Section 4). |
| **Email deliverability & inbound reply parsing** | Engineering + Ops Discipline | Dedicated warmed outreach domains (`trykollaborate.co`), SPF/DKIM/DMARC, bounce suppression, webhook reply threading. |
| **Prompt-injection & compliance sanitization** | Security Engineering | Treat all scraped websites, transcripts, and YouTube comments as **untrusted data**, never instructions; enforce strict schema validation before any external send or payout. |
| **Domain taste & “non-cringe” B2B positioning** | **Human Expertise** | AI defaults toward generic SaaS/marketing prose. Human domain taste must set the tone standards per vertical (chemical plants ≠ consumer SaaS). |
| **Founder trust & high-ticket deal closing** | **Human Expertise** | A B2B founder wiring \$5k–\$20k wants an accountable human on a 15-minute call before trusting an emerging platform. |
| **Experiment interpretation & strategic pivots** | **Human Expertise** | Telemetry tells you *what* happened (Variant B beat A); human judgment diagnoses *why* and decides which vertical or pricing model to double down on. |

---

## 4. The Cloudflare Durable Objects Harness — Reality Check & Telemetry Architecture

> [!NOTE]
> **Current Reality Check:** Today, Kollaborate v2 runs entirely on **Hetzner (Docker Compose + Caddy + Next.js + PostgreSQL 16)** — we do **not** currently have a Cloudflare Durable Objects harness deployed yet.
> However, adding a **Durable Objects Agent Harness** (or mirroring the exact same stateful-actor event log in Hetzner Postgres + `pg-boss`) is a textbook fit for Kollaborate’s long-running workflows.

### Why Durable Objects Fit Kollaborate’s Agentic Workflows
Every **SDR Prospect**, **Active Deal**, and **Live Video Campaign** is a **long-lived, stateful actor** spanning days or weeks (`pitched` → sleep 4 days → check reply → nudge → wait for ESIGN → wait for publish → Day-7 YouTube snapshot).
A Cloudflare Durable Object per actor gives you:
- **Single-threaded state isolation** per deal/prospect (no race conditions on simultaneous webhooks + follow-up timers)
- **Built-in durable timers (`Alarms`)** instead of fragile cron polling
- **Embedded per-actor SQLite + WebSocket push** straight to your Mission Control UI

*(Architectural trade-off: you can run a thin Cloudflare Worker + Durable Objects orchestration layer that calls your Hetzner Postgres/API, **or** keep everything on Hetzner with an append-only `agent_traces` table + `pg-boss` if you want zero multi-cloud sprawl early on. Either way, capture the exact same 5 telemetry streams below.)*

### The 5 High-Value Signals to Extract From an Agent Harness

1. **State-Transition & Drop-Off Telemetry**
   - Every transition `(actor_id, from_state, to_state, duration_ms, trigger)` — e.g., *“Deals with B2B clipping rights unchecked sign 2.1x faster”* or *“Prospects who open `/p/[slug]` within 2 hours reply 60% of the time.”*
2. **Full Agent Decision & Tool-Call Traces**
   - `(prompt_version, model, tokens_in/out, latency_ms, tools_called, confidence_score, cost_cents)` linked to real outcomes (`replied`, `signed`, `demos_booked`). Lets you swap in cheaper/faster models whenever accuracy holds — driving COGS toward zero.
3. **Human Override & Edit Diffs *(Your #1 Compounding Asset)***
   - Every time a human edits an AI-drafted SDR email, rewrites a talking point, rejects a YouTuber the AI scored `92/100`, or modifies a counter-offer, log `(ai_output, human_final, structured_diff, reason_tag)`.
   - **How it improves the platform:**
     - Automatically builds a **vertical-specific few-shot library** (so the agent stops making the same phrasing mistake twice).
     - Becomes your **automated eval suite** before shipping any new prompt or model upgrade.
     - Surfaces exact **calibration errors** (e.g., *“Agent over-scores channels with high student comment volume — add negative weight for homework/exam keywords”*).
4. **Failure, Anomaly & Adversarial Traces**
   - API quota limits, email bounces, spam complaints, hallucinated claims caught in 48h factual review, and suspected prompt-injection strings in scraped content. Automatically pauses a misbehaving campaign before it burns domain reputation.
5. **Private Outcome-to-Feature Attribution**
   - Connects `(company_profile + voice_features + pitch_variant) → (views, verified_clicks, demos_booked, revenue)`. Over 100+ campaigns, this trains a **private conversion ranker** no generic LLM or scraper can copy.

---

## 5. Human Leverage & Minimum Effective Team Design

| Stage | Team Size | Exact Roles & Time Allocation | Who You Do **Not** Hire |
|---|---|---|---|
| **Now → \$20k MRR** | **1 Person** *(Founder-Governor)* | **60%** GTM experiments, founder sales calls, creator relationships · **25%** Exception review & editing SDR/Deal outputs (generating edit diffs) · **15%** Directing AI coding agents on highest-leverage features & evals | No frontend/backend CRUD engineers, no manual SDRs, no account coordinators |
| **\$20k → \$100k+ MRR** | **2–3 People** | **1. Systems & Eval Architect** (security, data pipelines, harness telemetry, evals, payment invariants)<br>**2. Vertical Deal Strategist & Closer** (high-ticket founder calls, niche creator relationships, taste/pitch calibration, edge-case redlines)<br>**3. Part-time Data / Quality Evaluator** (Clipper extraction, edge-case YouTube audits, labeling golden evals) | Still no bloated agency ops team or 5-person engineering pod |

---

## 6. New Product Capabilities Unlocked by “Humans as Governors & Evaluators”

Once humans operate **above** execution instead of inside repetitive tasks, four differentiated product capabilities emerge:

1. **“Edit-to-Learn” Institutional Memory:** Every time you (or a client) edit a pitch or reject a creator, Kollaborate distills a permanent workspace rule (*“For chemical plant buyers, lead with read-only OPC-UA and never use generic ‘AI-powered’ phrasing”*). The product gets noticeably sharper every week it’s used.
2. **Exception-Only Deal Cockpit:** Instead of forcing humans to scan 100 active deals in spreadsheets, the UI collapses normal progress into silence and surfaces **only actionable exceptions** (a non-standard contract redline, a creator 48h overdue, a hot buyer question in YouTube comments, a reply from a target founder).
3. **Human-Verified Benchmark Intelligence (Monetizable Data Asset):** Pairing human-closed deals with automated YouTube/demo telemetry creates proprietary clearing-price and conversion benchmarks per technical niche — something brands will pay for directly.
4. **Accountable Human-Governed Execution Rail for External Agents (MCP):** In a world where every startup runs its own AI agent, **trust and accountability remain scarce**. Kollaborate becomes the verified, human-governed B2B distribution rail that external AI agents call via `/api/mcp` when they need real accredited voices, legally executed contracts, and verified pipeline.
