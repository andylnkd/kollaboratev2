# Kollaborate v2 — Verified B2B Distribution Infrastructure

Clean-slate, AI-native B2B distribution platform built for **high-LTV technical, industrial, agricultural, construction, and B2B software startups** working with trusted niche industry voices (5k–50k subscriber YouTubers, trade newsletters, podcasts, and working practitioners).

## Core Layers Built In

1. **Value-Before-Signup Public Site (`/`)** — Paste any company URL to extract target buyer ICP, specific technical pitch style, compliance guardrails (`Do Say` / `Never Say`), and suggested niche voice archetypes.
2. **Voice Identity & Buyer-Density Verification (`/ops` · `/api/voices/audit`)** — Queries **YouTube Data API v3** (free 10k units/day) for channel stats, recent uploads, and viewer comments + optional **Supadata** transcripts to score real buyer density and separate working practitioners from AI slop.
3. **Zero-Signup Contract & ESIGN Deal Room (`/d/[token]`)** — Auto-generates plain-English 1-page B2B Sponsorship Agreements (deliverables, 48h factual accuracy review, B2B clipping/usage rights, FTC disclosure, payment terms), verifies creator email via **6-digit OTP**, captures legal identity + typed/drawn signature, and outputs a tamper-evident 2-page **Signed PDF + ESIGN Audit Certificate** (SHA-256 hash, IP, UTC timestamp) — \$0 DocuSign cost.
4. **Campaign Operations, Follow-Up Radar & Live Video Tracking (`/ops`, `/c/[token]`, `/go/[code]`)** — Full deal pipeline with overdue follow-up nudges, passwordless Client Campaign Portal (`/c/[token]`) with 1-click shortlist approvals, bot-filtered `/go/[code]` tracking links, Cal.com/Calendly/HubSpot conversion webhook (`/api/webhooks/conversion`), and live YouTube video verification (views, description link check, comment buyer-question extraction).
5. **Streamable HTTP MCP Server (`/api/mcp`)** — Exposes `analyze_brand_url`, `audit_voice_channel`, `list_campaigns`, `create_campaign`, `create_deal_room`, `list_followups`, and `verify_published_video` so Claude, Cursor, or your own AI agent can operate Kollaborate directly.

## Quick Local Run

```bash
npm install
npm run dev
```

Works out of the box with a pre-seeded **Chemical Plant Automation** dataset when `DATABASE_URL` is unset (stored locally in `.kollaborate-local-store.json`).

## Connecting Hetzner PostgreSQL (Drizzle ORM)

```bash
cp .env.example .env
# Set DATABASE_URL to your Hetzner PostgreSQL 16 database
npm run db:push
npm run db:seed
```

## Deploying on Hetzner (Docker Compose + Caddy Auto-HTTPS)

```bash
cp .env.example .env
# Fill DATABASE_URL, NEXT_PUBLIC_APP_URL, KOLLABORATE_API_KEY, and optional YOUTUBE_API_KEY / LLM keys
APP_DOMAIN=kollaborate.co docker compose up -d --build
```

## Connecting Your AI Agent via MCP

```json
{
  "mcpServers": {
    "kollaborate": {
      "url": "https://kollaborate.co/api/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_KOLLABORATE_API_KEY"
      }
    }
  }
}
```
