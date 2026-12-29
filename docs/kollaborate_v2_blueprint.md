# Kollaborate v2 — AI-Native Startup, UX, Ops & Technical Blueprint

> **Design North Star:** Build a lean, high-margin B2B distribution engine that **one operator** can run profitably today (starting with your own industrial / agricultural / construction automation startup as **Customer #0**), while laying the exact **MCP/API + Agent + Accredited Trust** rails for an autonomous agentic future.

---

## 1. The "Customer #0" Reality Check (What Changes Right Now)

If you run your first real campaign for an industrial/ag/construction automation startup tomorrow, **here is the single biggest trap to avoid:**

> [!WARNING]
> **Never ask a cold YouTuber, newsletter writer, or LinkedIn operator to "sign up for a marketplace" before there is money on the table.**
> Asking busy technical experts to create an account, fill out a profile, and upload ID just to hear a pitch kills 90% of replies.

### The Realistic Day-1 Flow (Zero Friction for Both Sides)

```mermaid
sequenceDiagram
    participant Brand as "Brand (Customer #0)"
    participant Engine as "Kollaborate AI Engine"
    participant Op as "1 Operator (Approval)"
    participant Voice as "External Voice (YouTuber / Newsletter)"

    Brand->>Engine: Paste URL + target buyer + budget
    Engine->>Brand: 30s Value-First Preview (ICP + 5 real matched voices & quotes)
    Brand->>Engine: Fund campaign & set guardrails
    Engine->>Engine: Deep discovery + transcript/post intent scoring + native-style briefs
    Engine->>Op: Queue tailored pitches (Approval Feed)
    Op->>Engine: 1-click Approve (15 min/day)
    Engine->>Voice: Personalized email (NO signup link, real offer)
    Voice->>Engine: Replies directly by email (rates / questions)
    Engine->>Op: AI parses reply & drafts counter-offer
    Op->>Engine: 1-click Approve counter
    Engine->>Voice: Sends 1 Magic Deal Link (no password)
    Voice->>Engine: 1-click e-sign + grabs tracked link + Stripe Express payout (KYC)
    Note over Voice,Engine: Optional 1-click toggle: "Turn on Represent Me for future B2B deals"
    Voice->>Brand: Publishes content with tracked link
    Engine->>Brand: Live ROI Dashboard (Clicks -> Booked Demos -> Cost/Demo)
```

### Why This Works *Today* (Without Waiting for Ecosystem Adoption)
1. **External voices never "join a platform" to negotiate.** All early outreach and negotiation happens in normal email (captured automatically via inbound email webhooks).
2. **Accreditation happens naturally at payout.** The one moment every YouTuber/writer gladly completes KYC/identity verification is when **money is ready to be transferred to their bank account**. Using **Stripe Connect Express** gives you legal identity verification + bank verification + 1099/W-8BEN tax compliance in one step, with zero awkward "verify yourself for a badge" friction.
3. **"Represent Me" grows passively from real closed deals.** At the bottom of the Magic Deal Room (after they just had the smoothest sponsorship experience of their life), a single toggle asks: *"Want us to bring you more vetted B2B sponsors like this & handle your inbound inquiries?"* — turning cold voices into your accredited supply graph automatically.

---

## 2. Business & 1-Operator Operating Model (AI-Native Cost Structure)

The business constraint is clear: **no hiring — 1 operator runs everything.** That means Kollaborate must be AI-native in **operating leverage**, not just marketing copy.

### What AI Runs 24/7 vs. What the 1 Operator Does (~30–45 min/day)

| Function | Automated by Kollaborate AI (90%) | 1 Operator Review (10%) |
|---|---|---|
| **Brand Strategy & ICP** | Crawls brand site, docs, pricing; outputs ICP, buyer pain points, intent search terms | Quick sanity check on positioning |
| **Voice Discovery & Vetting** | Pulls YouTube channels/transcripts, Substack/trade newsletters, podcasts; scores buyer-intent fit & audience authenticity | Approves shortlist (bulk swipe/check) |
| **Native Briefs & Outreach** | Writes pitch referencing specific recent videos/articles + talking points in the voice's natural tone; manages 3-step follow-ups | 1-click approve batch before first send |
| **Negotiation** | Reads inbound email replies, extracts rate/deliverables, drafts counter-offer within brand budget guardrails | Approves final deal terms before locking |
| **Paperwork & Payouts** | Generates 1-page standard contract, sends Magic Deal Link, verifies live URL/video mention, triggers Stripe payout | Handles rare disputes or edge cases |
| **Attribution & Reporting** | Tracks clicks, UTM conversions, Cal.com/Calendly/HubSpot/Stripe webhooks; sends weekly executive ROI brief | None (100% automated) |

### Lean Monthly Fixed Infrastructure Cost (Hetzner)

Because you already have Hetzner and are running lean, your fixed overhead is almost negligible:

| Component | Recommended Setup | Est. Fixed Cost / mo |
|---|---|---|
| **Compute + DB** | Your existing Hetzner server (Docker Compose: Next.js + Worker + Postgres w/ `pgvector`) | **\$0 incremental** (or ~\$15–\$30 VPS) |
| **Off-box Backups** | Hetzner Storage Box or Cloudflare R2 | **\$3 – \$5** |
| **Email (Outbound + Inbound)** | Resend / Postmark (custom sending domains + inbound webhook) | **\$20** |
| **LLM Tokens (Tiered)** | Fast/cheap models for extraction/scoring + frontier model for briefs/negotiation | **\$30 – \$100** (scales strictly with active revenue) |
| **Discovery Data APIs** | YouTube Data API (free tier) + web/RSS search API (Tavily / Exa / Serper) | **\$20 – \$50** |
| **Auth & Payments** | Better Auth (self-hosted on Postgres: \$0) + Stripe (pay-per-transaction only) | **\$0 fixed** |
| **Total Fixed Burn** | | **~\$75 – \$200 / month** |

### Monetization (Cash-First, Aligned With Revenue)
- **Phase 1 (Yourself + First 5–10 B2B Clients — "AI-Managed Distribution"):**
  - Charge B2B startups/services **\$1,500–\$2,500/mo platform & agent fee** + their direct placement budget (escrowed/passed through via Stripe), *or* a clean **15–20% margin on total campaign spend**.
  - At just **5 paying B2B clients**, that’s **\$7.5k–\$12.5k/mo gross profit** run by **1 operator** on **<\$200/mo infra**.
- **Phase 2 (Self-Serve + "Represent Me" + API/MCP):**
  - Brands self-serve campaigns (subscription + usage/take-rate).
  - Accredited voices on **"Represent Me"** pay **\$0 upfront** and share **10–15%** of deals Kollaborate brings or negotiates for them (still cheaper than a 20% human talent agent).

---

## 3. UX Architecture (The Front End as a Steering Wheel)

Keep the UI radically minimal — **4 focused surfaces**, zero clutter (no blogs, no Discord bots, no giant filter spreadsheets):

### Surface 1: Public "Value-Before-Signup" Landing (`/`)
- Single prominent input: **"Enter your website URL"** (+ optional 1-line goal, e.g., *"Book demos with commercial farm & construction fleet managers"*).
- **Live 30-second stream**: Shows the AI crawling the site → extracting exact buyer pain points → returning **5 real, matched voices** (with real recent video/article excerpts explaining *why* their audience is in buying mode) + **1 sample native-style talking point**.
- CTA: **"Launch this campaign"** (only *now* asks for sign-up / workspace creation).

### Surface 2: Campaign Mission Control (`/campaigns/[id]`)
Three clean tabs — nothing more:
1. **Radar & Shortlist:** Ranked voices with *Intent Fit Score*, *Why this voice matches*, *Estimated Rate*, and a preview of the *Native-Style Brief* written in that voice's tone. 1-click **Approve for Outreach** or **Skip**.
2. **Decision Queue (Approval Inbox):** A Linear-style inbox showing ONLY items needing human approval:
   - Outbound pitches queued to send
   - Inbound voice replies with AI-suggested counter-offer
   - Final deal terms ready to lock
3. **ROI Telemetry:** Clean proof-of-value board: **Spend → Verified Clicks → Booked Demos / Leads → Cost per Demo**, broken down per voice, with live deliverable verification status (`Scheduled → Verified Live → Paid`).

### Surface 3: Zero-Signup Magic Deal Room (`/d/[token]`)
The **only** page a YouTuber, podcaster, or newsletter writer ever has to open:
- Clean 1-page offer summary (Brand, Deliverable, Base + Performance Bonus, Target Date)
- **Native-Style Talking Points** (written to sound like *them*, editable — not stiff ad copy)
- **1-Click Accept & E-Sign** (stores signed terms snapshot + IP/timestamp)
- **Unique Tracked Link** (`go.kollaborate.co/<code>`) ready to paste into their YouTube description / newsletter
- **Get Paid (Stripe Connect Express)** — 2-minute payout & legal identity setup
- **Optional Toggle:** *"Represent Me — auto-receive vetted B2B sponsors above my \$X floor rate & get my own `kollaborate.co/rep/<handle>` link."*

### Surface 4: Public "Represent Me" Inbound Page (`/rep/[handle]`)
For accredited voices who opt in:
- Shows verified identity + verified audience metrics + past Kollaborate deal reliability
- Any inbound brand can drop their URL + budget → Kollaborate's Talent Agent qualifies them, checks fit against the voice's guardrails, and brings a pre-negotiated offer into the voice's inbox.

---

## 4. High-End Backend & Technical Design (Hetzner + API/MCP-First)

### Core Architectural Principle: One Engine, Three Interfaces
Build all business logic inside a clean **Domain Service Layer (`packages/core` or `src/server/services`)**. The **Web UI**, **REST API**, and **MCP Server** are thin adapters calling the exact same typed services, permissions, and audit log.

```mermaid
flowchart TB
    subgraph Clients["Three First-Class Interfaces"]
        UI["Next.js Web App (Mission Control & Deal Room)"]
        MCP["Kollaborate MCP Server (/api/mcp - Streamable HTTP)"]
        API["Public / Partner REST API (/api/v1)"]
        EmailIn["Inbound Email Replies & Webhook Events"]
    end

    subgraph Core["Shared TypeScript Domain Services"]
        BrandSvc["Brand & ICP Intelligence Service"]
        RadarSvc["Voice Discovery & Intent Scoring Service"]
        OutreachSvc["Agentic Outreach & Negotiation Service"]
        DealSvc["Deal Room, Contract & Payout Service"]
        AttrSvc["Attribution Redirect & Conversion Service"]
    end

    subgraph Infra["Single Hetzner Server (Docker Compose + Caddy)"]
        PG[("PostgreSQL 16 + pgvector + pg-boss")]
        Worker["Background Agent Worker (Node.js / TypeScript)"]
    end

    subgraph External["External Rails (Best-in-Class APIs)"]
        LLMs["LLM Router (Fast + Frontier Models)"]
        Search["YouTube API + Web/Newsletter Search"]
        Email["Resend / Postmark"]
        Stripe["Stripe Billing + Stripe Connect Express"]
    end

    UI --> Core
    MCP --> Core
    API --> Core
    EmailIn --> OutreachSvc

    Core --> PG
    Core -->|"Enqueue async jobs"| PG
    PG -->|"Poll jobs (pg-boss)"| Worker
    Worker --> Core

    BrandSvc --> LLMs
    RadarSvc --> Search
    RadarSvc --> LLMs
    OutreachSvc --> Email
    OutreachSvc --> LLMs
    DealSvc --> Stripe
```

### Stack Decisions (Optimized for Hetzner + Solo Maintainability)
- **Language & Framework:** **Next.js 15 (App Router) + TypeScript + Tailwind + shadcn/ui** with `output: "standalone"`.
- **Database:** **PostgreSQL 16 + `pgvector` + `pg_trgm`** (relational data + semantic vector matching + fuzzy search + background job queue in **one** database).
- **ORM:** **Drizzle ORM** — lightweight, zero Prisma binary bloat in Docker, native `pgvector` support, clean SQL migrations.
- **Background Jobs:** **`pg-boss`** (runs directly on Postgres — no Redis required until high scale). Handles site crawling, YouTube/newsletter ingestion, embeddings, scheduled email follow-ups, and deliverable verification.
- **Auth:** **Better Auth** (self-hosted on Postgres, \$0 per-user cost, magic links + Google OAuth + API keys for MCP/REST).
- **Email Engine:** **Resend or Postmark** with dedicated outreach subdomain (e.g., `deals@mail.kollaborate.co`) + inbound reply webhook mapping `reply+<dealId>@...` straight into the right deal thread.
- **Payments & KYC:** **Stripe Billing** + **Stripe Connect Express** (identity verification + tax forms + automated split payouts).
- **Attribution Redirector:** Lightweight Next.js route (`/go/[code]`) logging verified clicks (with bot filtering) and redirecting in <20ms, plus webhook endpoints for **Cal.com, Calendly, HubSpot, Stripe, and custom JS pixel**.

### Clean Core Data Model (10 Tables — Replacing NocoDB Completely)

1. **`organizations`** — Brand workspaces (domain, crawled product summary, ICP JSON, billing/Stripe customer ID, API keys).
2. **`campaigns`** — Objective, target buyer persona, intent keywords, budget cap, target CPA/demo cost, status, AI strategy brief.
3. **`voices`** — Domain experts/publishers (name, primary email, niche, platforms JSON, audience stats, `represent_me_enabled`, `rep_handle`, `floor_rate_cents`, `stripe_connect_account_id`, `accreditation_status`).
4. **`voice_content_items`** — Recent YouTube videos/transcripts, newsletter posts, podcast episodes (`url`, `title`, `summary`, `published_at`, `embedding vector(1536)`).
5. **`campaign_matches`** — Link between `campaign` and `voice` (`intent_score`, `fit_reasoning`, `matched_content_ids`, `suggested_rate_cents`, `native_brief_draft`, `status`).
6. **`deals`** — Active commercial agreement (`magic_token`, `stage`, `base_fee_cents`, `perf_bonus_cents`, `platform_fee_bps`, `deliverable_spec`, `contract_snapshot`, `signed_at`, `deliverable_url`, `verified_live_at`, `paid_at`).
7. **`outreach_messages`** — Full email thread (`deal_id`, `direction: outbound|inbound`, `subject`, `body`, `ai_generated`, `approval_status`, `sent_at`, `scheduled_for`, `provider_message_id`).
8. **`tracking_links`** — Unique short codes (`code`, `deal_id`, `destination_url`, `utm_params`).
9. **`conversion_events`** — Real ROI ledger (`tracking_link_id`, `event_type: click|lead|demo_booked|signup|revenue`, `value_cents`, `source`, `is_bot`, `created_at`).
10. **`agent_audit_logs`** — Every autonomous or MCP action taken (actor: human vs. AI vs. external MCP client, tool called, reasoning, input/output) — critical for trust and debugging.

*(Your existing `nc_1o1g___brand_master_dev` table in Hetzner Postgres can stay untouched in an `archive` schema if you ever want to mine it, while v2 runs on a clean `public` schema.)*

---

## 5. The Kollaborate MCP Server (Exposed From Day 1)

Expose a remote **MCP server** (using the official `@modelcontextprotocol/sdk` over Streamable HTTP at `/api/mcp`, authenticated via workspace Bearer API key) so **your own AI agents (Claude, Cursor, OpenClaw/NanoClaw) and future customer agents** can operate Kollaborate programmatically:

### Initial MCP Tool Surface
| MCP Tool | What It Does |
|---|---|
| `analyze_brand_url` | Crawls a URL, extracts ICP, buyer pain points, and returns 5 instant matched voices + sample native angle |
| `create_campaign` | Creates a campaign with budget, target buyer, and guardrails |
| `discover_voices` | Runs intent-based discovery (internal accredited voices + live YouTube/newsletter radar) and scores fit |
| `generate_native_brief` | Generates talking points & pitch tailored to a specific voice's actual tone and recent content |
| `queue_outreach` | Enqueues a pitch into the human Approval Queue (or sends immediately if workspace auto-send guardrail allows) |
| `list_pending_approvals` | Returns pitches, inbound replies, and deal terms awaiting 1-click decision |
| `approve_action` | Approves a queued pitch, counter-offer, or payout release |
| `get_campaign_roi` | Returns live Spend, Clicks, Booked Demos, Cost/Demo, and per-voice conversion breakdown |

> [!TIP]
> **Huge bonus for your 1-operator setup:** You can literally run Kollaborate from your own AI assistant (like Claude or your NanoClaw/WhatsApp agent!) via this MCP server — *"Show me today's pending voice replies for my automation campaign and approve the two under \$1,000."*

---

## 6. Deployment & Ops on Hetzner (Zero-DevOps Headache)

On your existing Hetzner server:
- Run **4 lightweight Docker containers** via `docker-compose.yml` (or managed via **Coolify / Dokploy** for git-push deploys):
  1. `caddy` — Automatic HTTPS, reverse proxy for `kollaborate.co`, `go.kollaborate.co`, and `api.kollaborate.co`
  2. `web` — Next.js standalone app + REST API + `/api/mcp` server
  3. `worker` — Dedicated Node.js `pg-boss` worker (crawling, YouTube/RSS ingestion, embeddings, email follow-ups, deliverable checks)
  4. `postgres` — PostgreSQL 16 with `pgvector` extension (bound strictly to internal Docker network, never exposed publicly)
- Put **Cloudflare (free)** in front for DNS, SSL edge, DDoS protection, and caching.
- Run a daily cron `pg_dump | gzip` backup to **Hetzner Storage Box** or **Cloudflare R2**.

---

## 7. Pragmatic Build Roadmap (Dogfood-Ready Fast)

Instead of spending 4 months building before sending a single real pitch, ship in **3 tight phases**:

### Phase 1 — Engine + "Value Before Signup" + MCP Core *(Weeks 1–2)*
- Clean v2 TypeScript repo (`Next.js + Drizzle + pgvector + pg-boss + Better Auth + Docker Compose`)
- `analyze_brand_url` + live **YouTube & Newsletter Voice Discovery** pipeline (tested directly on **industrial, agricultural, and construction automation**)
- Native-style brief generator
- Public `/` Value-First experience + initial `/api/mcp` server exposing discovery & brief tools

### Phase 2 — Agentic Outreach + Magic Deal Room + Attribution *(Weeks 3–4 — Run Your First Real Campaign!)*
- Approval Queue UI + Resend outbound/inbound email threading + AI reply parsing & counter-drafting
- Zero-signup Magic Deal Room (`/d/[token]`) with 1-click e-sign & native talking points
- `/go/[code]` tracked redirect links + Cal.com/Calendly/Stripe conversion webhooks + ROI Telemetry screen
- **Milestone:** Run a real campaign for your own automation startup and close your first 3–5 live placements.

### Phase 3 — Accreditation + Payouts + "Represent Me" Loop *(Weeks 5–6)*
- Stripe Connect Express payout + legal identity KYC inside the Magic Deal Room
- Automated deliverable verification worker (verifies the published YouTube video / newsletter contains the link & mention)
- Public `/rep/[handle]` inbound page + "Represent Me" opt-in toggle to compound your accredited voice supply

---

## Decisions Needed Before We Start Building

1. **Where should v2 live?** Build cleanly in your empty `andylnkd/kollaboratev2` repo (leaving `kollaborate_v1` as an archive), or in a fresh branch/directory inside `kollaborate_v1`?
2. **LLM provider preference:** Do you want to route through **OpenAI / Anthropic directly** or **OpenRouter** (so we can easily pair cheap models for transcript extraction/scoring with frontier models for strategy & native briefs)?
3. **First live test subject:** When we test Phase 1, do you want to point the crawler straight at your own startup's URL / pitch (industrial / ag / construction automation) so we immediately validate voice discovery quality on real data?
