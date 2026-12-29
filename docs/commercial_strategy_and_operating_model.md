# Kollaborate — Commercial Strategy, Unit Economics & Scientific Discovery Operating Model

> **Core Strategic Identity:** Kollaborate is **NOT** a traditional agency and **NOT** a bloated consumer creator marketplace. It is an **agentic, deterministic-first, low-cost commercial discovery & distribution company** — a machine built to systematically run **macro-to-micro experiments** across underserved markets where traditional agency economics fail, automate 95% of execution with deterministic code + MCP tools + decision models, and keep humans strictly at high-stakes decision gates.

---

## 1. Where Is the Actual Economic Opportunity? (Where the Agency Model Fails)

Traditional agencies have a hard headcount floor: a human account manager + strategist costs \$8k–\$15k/month in loaded labor, forcing agencies to reject any business spending under **\$10k–\$25k/month** and leaving massive underserved pockets untouched.

Our advantage is **not** replacing expensive humans with an equally expensive chain of LLM calls. Our advantage is **collapsing marginal execution cost to near-\$0** through deterministic pipelines, MCP tool loops, and lightweight decision models — unlocking high-value, non-commoditized verticals where agencies cannot operate profitably.

### Macro Vertical Cycling Priority (Underserved First, Crowded E-Commerce Last)

Rather than guessing one permanent niche up front — or jumping into cutthroat, agency-saturated verticals — Kollaborate systematically **cycles through macro verticals** using time-boxed 14-day experiments:

| Priority Wave | Example Verticals | Avg Customer Value | Why Agencies Fail / Why Opportunity Exists | Experiment Verdict Approach |
|---|---|---|---|---|
| **Wave 1 — Starting Wedge (Immediate Domain Fluency)** | **Industrial, Agricultural & Construction Automation** *(incl. Customer #0)* | **\$20k – \$250k+** | Too technical for generalist marketers; tiny niche YouTube channels (1.5k–50k subs) agencies ignore. | Prove full end-to-end loop + first paid pilots here first. |
| **Wave 2 — Specialized High-LTV B2B & Technical** | **AI / DevTools / Data Infra, Niche B2B Services & Systems Integrators** | **\$15k – \$300k+** | Budgets (\$2k–\$6k/mo) fall below agency retainer floors; zero in-house distribution team. | Fast digital conversion paths; strong YouTube practitioner overlap. |
| **Wave 3 — Underserved Specialized Trades, Health & Local/Regional High-Ticket** | **Hardwood Flooring / Commercial Flooring Contractors, Early Childhood Speech Therapy Clinics & Tools, Specialty Clinics & Trades** | **\$3k – \$40k+** per job or patient LTV | High-intent YouTube/search audiences (*"how to refinish hardwood floors"*, *"toddler speech delay exercises"*); completely ignored by creator agencies; traditional lead-gen is spammy. | Test strictly with real willingness-to-pay & churn filters — double down ONLY where unit economics clear our LTV/CAC bar. |
| **Wave 4 — Deferred (Test Last)** | **Commodity DTC E-Commerce, Dropshipping, Generic Low-Margin Local SMBs** | **\$40 – \$500** | Heavily competed by incumbent agencies, affiliate networks, and ad platforms; brutal ROAS haggling and high churn. | **Deliberately last** — only touch after our automated cost curve & decision models are unbeatable. |
| **Compounding Supply Moat (All Waves)** | **Mid-Tail Trusted Voices (1.5k–100k subs) — "Represent Me"** | **\$10k – \$80k/yr** in deals | Talent agents demand 20% and ignore sub-100k niche channels. | Zero-signup operational Deal Room (`/d/[token]`) → 10–15% take-rate on closed deals. |

---

## 2. Avoid Premature Compilation: Right-Sized Model Routing & The Compilation Ladder

**Core Principle:** *Never give up the broad, zero-shot exploration power of LLMs — that is the entire reason Kollaborate can cycle across brand-new verticals in days instead of months. Control cost through **right-sized model routing** and **graduating proven workflows down the compilation ladder**, never by prematurely hardcoding rigid rules on untested niches.*

| Capability Tier | What Runs | Best Used For | Marginal Cost |
|---|---|---|---|
| **Tier 1 — Deterministic Code & Free APIs** | SQL, HTTP crawlers, YouTube Data API v3 (`search.list`, `videos.batchGetStats`, `commentThreads.list`), timestamp watchdogs, Reverse-Sponsor link extraction | Plumbing, fetching, Shorts stripping, deduping, overdue deal alerts, baseline templates | **\$0.00 / run** |
| **Tier 2 — Open-Source / Ultra-Cheap Small Models** *(Qwen, Llama, DeepSeek, Flash via OpenRouter)* | High-volume semantic exploration across brand-new verticals without writing custom parsers | Broad macro vertical exploration (reading messy homepages & YouTube comments in *Hardwood Floors*, *Speech Therapy*, *Industrial Automation* zero-shot), extracting structured semantic features | **Pennies / 100 entities** |
| **Tier 3 — Tabular Decision Models** *(Random Forest, LightGBM, Contextual Bandits on CPU)* | Trained strictly once a vertical or cross-vertical pool has 150+ real human/outcome labels | Calibrated ranking across 10k+ rows, **Send vs. Don't Send** gates, exploration/exploitation splits, `<30%` accept-rate circuit breakers | **\$0.00 / inference** |
| **Tier 4 — Frontier Reasoning & Voice / Multimodal Models** | Hard-capped (`LLM_DAILY_MAX_CALLS`) high-intelligence calls strictly where depth or human-grade persuasion moves revenue | Complex strategy synthesis, high-stakes personalized outreach/creative, voice/audio workflows, and **LLM-as-Machine-Builder** (reviewing traces & edit diffs to propose compiled rules/features behind eval gates) | **Targeted, high-ROI spend** |

**The Compilation Ladder:**
1. **Explore (Days 1–14 of a new vertical):** Use **Tier 2 flexible open-source/small LLM agents + MCP tools** to test a brand-new vertical in hours with zero throwaway engineering.
2. **Validate (Vertical passes Kill Gate, 150+ labels):** Pair cheap semantic feature extraction with **Tier 3 Random Forest / LightGBM decision models** for calibrated ranking & *Send / Don't Send* gating.
3. **Compile & Scale (1,000+ decisions):** Let **Tier 4 LLM-as-Machine-Builder** inspect accumulated `agent_runs` + human `decision_events` (edit diffs & rejection reasons) and propose compiled code, features, or model retrains — promoted only after beating the incumbent on held-out time-split evals.

Every tier invokes the exact same **MCP Tool Spine (`/api/mcp`)** and logs `model_tier`, `policy_version`, and `estimated_cost_usd` into `approval_queue` & `decision_events`, so every micro-experiment proves its exact ROI per dollar.

---

## 3. Clean 3-Persona Product Architecture

Mixing buyers, operators, and creators on the same surface creates clutter and kills conversion. Kollaborate separates the three personas strictly:

1. **Persona #1 — The Paying Buyer (Brand) · Public Front Door (`/`, `/blog`, `/app`):**
   - The **only** persona the public signed-out website speaks to, because brands initiate the financial transaction.
   - Crisp positioning, live Strategy Preview, 1-click Google Sign-In (`/sign-up`), and verified shortlist intake (`/#start`).
   - Logged-in Brand Workspace (`/app` + `/c/[token]`): scoped strictly to their own campaigns, shortlist approvals, and live demo attribution.
2. **Persona #2 — The Operator · Agent-First HITL Decision Console (`/ops`, `/ops/agents`, `/explore`):**
   - **Not a manual CRM.** Agents run deterministic discovery, enrichment, matching, and watchdog loops in the background and write finished proposals into a single **Approval Queue (`approval_queue`)**.
   - Humans spend 90% of their time on fast high-stakes decisions: **`Approve & Execute`**, **`Edit & Send`** (auto-logging human edit diffs), or **`Reject + 1-line reason`**.
   - Houses the continuously enriched **48,763+ Company & Voice Database (`/explore`)** — our internal prospecting engine *and* an asset monetizable externally via scoped MCP API keys later.
3. **Persona #3 — The Creator (Voice) · Zero-Signup Operational Tool (`/d/[token]` → later `/creator`):**
   - Creators are **never** acquired as public SaaS customers. They use Kollaborate purely as a frictionless operational rail: zero-signup **Magic Deal Room (`/d/[token]`)** for brief review, 6-digit OTP ESIGN contract signing, draft uploads, and fast payouts.
   - Only deal-proven creators who opt into **"Represent Me"** later earn access to a gated, lightweight Partner & Payout Portal (`/creator` + public `/rep/[handle]` inbound page).

---

## 4. Top-to-Bottom Scientific Experimentation (Macro to Micro)

Every assumption in the business is treated as a falsifiable, cheap, time-boxed experiment — zero emotional attachment to verticals, models, or tactics.

```mermaid
flowchart TD
    M["MACRO LAYER: Cycle Underserved Verticals (Industrial Automation -> B2B Tech -> Hardwood Floors / Speech Therapy -> ... -> DTC Last)"] --> S["14-Day Sprint Hypothesis Card (Segment + Offer + Pre-Committed Kill Criteria)"]
    S --> D["DETERMINISTIC AGENT LOOPS ($0): Company Selection + Contact Crawl + YouTube Discovery + Reverse-Sponsor Extraction"]
    D --> MIC["MICRO LAYER: Controlled Experiments (Decision Models: Send/Don't Send · Template $0 vs Small LLM vs Frontier LLM · Offer & Channel Variants)"]
    MIC --> H["HUMAN-IN-THE-LOOP GATE (/ops): Approve / Edit (Log Diff) / Reject (+ Reason) + Live Calls"]
    H --> V{"14-Day Hard Evidence Verdict (Booked Calls & Paid Pilots ONLY)"}
    V -->|"Failed Kill Gate"| K["KILL / ROTATE TO NEXT MACRO VERTICAL"]
    V -->|"Passed Scale Gate"| A["CODIFY INTO DECISION MODEL & AUTONOMOUS LOOP"]
```

### What We Experiment On
- **Macro Experiments (Vertical Discovery):** Test 30–50 live prospects per vertical in ≤ 14 days. Measure *only* hard demand signals (decision-maker calls booked, invoices paid, signed pilot commitments — never opens or polite *"keep me posted"* replies).
- **Micro Experiments (Execution & Decision Optimization):**
  - **Model & Cost Tiers:** Deterministic Template (\$0) vs. Small LLM (\$0.001) vs. Frontier LLM (\$0.02) — never pay for a bigger model unless it measurably lifts booked calls/revenue.
  - **Pure Decision Models:** Send vs. Don't Send classifiers, B2B intent-signal weighting (*Reverse-Sponsor* vs. *Active Ads* vs. *Fresh Launch*), creator buyer-density thresholds, and mandatory **10–20% exploration slices** (epsilon-greedy / Thompson sampling) so sparse B2B reply data doesn't trap the model in local optima.
  - **Channel & Offer Variants:** Email vs. multi-touch (email + LinkedIn), Plain Text + Verbatim Comment Quote vs. Visual Proof Card, Base + Per-Qualified-Demo vs. 3-Voice Pilot pricing.

---

## 5. Building a Transaction-Linked Revenue Engine (3-Layer Hybrid Model)

Pure *"pay only on final closed sale"* breaks in B2B due to long sales cycles (3–9 months), bad client closers, and creators refusing \$0 upfront. Instead, link pricing directly to **fast, objective commercial events (7–21 days)**:

1. **Layer 1 — Modest Pilot / Base Infrastructure Fee:** Filters tire-kickers and covers base ops + media pass-through (starting with a focused **3-voice pilot**, never a \$20k/mo agency retainer).
2. **Layer 2 — Verifiable Mid-Funnel Outcome Fee:** Optional **Pay-per-Qualified-Demo / Verified Lead** (objective criteria verified via Cal.com/Calendly within 14 days).
3. **Layer 3 — Marketplace Take-Rate & External MCP Data Rail:** **10–15% transaction take-rate** on closed creator deals ("Represent Me") + **prepaid credit packs** for external AI agents querying our continuously enriched company & verified-voice database via `/api/mcp`.

---

## 6. Where Humans Remain Permanently Indispensable

| Human Role | Why It Cannot Be Delegated Away |
|---|---|
| **Macro Vertical Selection & Ruthless Killing** | Agents optimize locally forever inside a dead vertical; only humans declare *"kill vertical X today and rotate to vertical Y."* |
| **High-Stakes Trust, Calls & Negotiation** | Buyers committing \$5k–\$50k want human accountability; live calls uncover unarticulated pain that never appears on websites. |
| **Email & Voice Quality Gates** | Humans catch subtle cringe, protect domain reputation, and produce the `Approve / Edit-Diff / Reject` training labels that make decision models smarter. |
| **Guardrails & Cost Circuit Breakers** | Humans set daily send caps, LLM spend ceilings, and `<30%` accept-rate auto-pause policies. |

### The 7 Company-Level North Star Metrics
1. **Paid Pilots Closed / Month** (real willingness-to-pay, never vanity metrics)
2. **Revenue per Human Hour** (proves true agentic leverage, not disguised agency labor)
3. **AI + Data COGS per Active Client** (enforces deterministic-first cost discipline; target **< 5% of net revenue**)
4. **Macro Experiment Cycle Time** (new vertical hypothesis → Kill or Scale verdict in **≤ 14 days**)
5. **Net Gross Margin** (after media pass-through + compute/AI COGS; target **≥ 65–75%**)
6. **Verified Demos / Leads Delivered Within 30 Days** (retention & outcome-pricing proof)
7. **Creator "Represent Me" Opt-In Rate** (compounding supply moat; target **≥ 40%**)
