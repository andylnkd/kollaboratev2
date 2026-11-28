import Link from "next/link";
import { ArrowRight, CheckCircle2, FileCheck2, Radio, ShieldCheck, Terminal } from "lucide-react";
import Navbar from "@/components/Navbar";
import UrlAnalyzerDemo from "@/components/UrlAnalyzerDemo";
import IntakeForms from "@/components/IntakeForms";

export default function HomePage() {
  return (
    <div>
      <Navbar />

      <main>
        {/* Hero */}
        <section style={{ padding: "72px 0 56px" }}>
          <div className="container">
            <div className="split-main-aside" style={{ gap: "44px", alignItems: "center" }}>
              <div>
                <span className="kicker">B2B Technical &amp; Industrial Distribution</span>
                <h1 className="hero-title">
                  Put your product in front of decision-makers through voices they actually trust.
                </h1>
                <p className="lead-copy" style={{ marginTop: "20px" }}>
                  Kollaborate helps B2B tech, industrial automation, and professional services teams
                  execute sponsorships with niche YouTubers, trade newsletters, and working
                  practitioners — with audience verification, 1-page e-sign contracts, follow-up
                  operations, and live video &amp; demo attribution built in.
                </p>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", marginTop: "28px" }}>
                  <Link href="#strategy-preview" className="btn btn-primary">
                    Preview Your Strategy
                    <ArrowRight size={15} />
                  </Link>
                  <Link href="/d/apexflow-alex-controls" className="btn btn-secondary">
                    Inspect Live Deal Room
                  </Link>
                  <Link href="/ops" className="btn btn-ghost">
                    Open Operator Desk
                  </Link>
                </div>
              </div>

              {/* Editorial Proof Card: Concrete 10k-sub Chemical Plant Case */}
              <aside className="sheet" style={{ padding: "26px" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "14px",
                  }}
                >
                  <span className="kicker">Field Case · Chemical Plant Automation</span>
                  <span className="badge badge-verified">96/100 Buyer Density</span>
                </div>

                <h2 style={{ fontSize: "21px", lineHeight: 1.25 }}>
                  Why a 10,000-subscriber controls engineer outperforms a 500k generalist channel.
                </h2>
                <p style={{ fontSize: "13.5px", color: "var(--ink-secondary)", margin: "10px 0 16px" }}>
                  Before a single email goes out, Kollaborate audits recent transcripts and comment
                  threads via YouTube API to verify real plant engineers are asking active buying
                  questions — not bots or students.
                </p>

                <div
                  className="sheet-subtle"
                  style={{ padding: "14px", fontSize: "13px", marginBottom: "16px" }}
                >
                  <span className="kicker-muted">Verbatim Comment Proof Captured</span>
                  <p
                    style={{
                      margin: "6px 0 4px",
                      fontStyle: "italic",
                      color: "var(--ink-primary)",
                    }}
                  >
                    “We just hit 600 nuisance alarms on our reactor cooling loop last night shift.
                    What are you using to correlate valve position drift before the trip?”
                  </p>
                  <span className="font-mono" style={{ fontSize: "11px", color: "var(--accent-forest)" }}>
                    — Dan_ControlsEng · Verified Practitioner Signal
                  </span>
                </div>

                <div className="grid-3" style={{ gap: "10px" }}>
                  <div>
                    <div className="kicker-muted">Views Tracked</div>
                    <div className="font-serif" style={{ fontSize: "22px", marginTop: "2px" }}>
                      6,420
                    </div>
                  </div>
                  <div>
                    <div className="kicker-muted">Verified Clicks</div>
                    <div className="font-serif" style={{ fontSize: "22px", marginTop: "2px" }}>
                      114
                    </div>
                  </div>
                  <div>
                    <div className="kicker-muted">Plant Demos</div>
                    <div className="font-serif" style={{ fontSize: "22px", marginTop: "2px" }}>
                      4
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </section>

        {/* Interactive Value-Before-Signup Demo */}
        <section style={{ padding: "12px 0 64px" }}>
          <div className="container">
            <UrlAnalyzerDemo />
          </div>
        </section>

        {/* Core Operational Pillars */}
        <section
          id="how-it-works"
          style={{
            padding: "64px 0",
            borderTop: "1px solid var(--border-hairline)",
            borderBottom: "1px solid var(--border-hairline)",
            background: "var(--bg-surface)",
          }}
        >
          <div className="container">
            <div style={{ maxWidth: "680px", marginBottom: "40px" }}>
              <span className="kicker">Built for Real B2B Execution</span>
              <h2 className="section-title" style={{ marginTop: "8px" }}>
                Zero consumer-influencer clutter. Four operational layers that actually close
                pipeline.
              </h2>
            </div>

            <div className="grid-2" style={{ gap: "24px" }}>
              <div style={{ padding: "24px", border: "1px solid var(--border-hairline)", borderRadius: "var(--radius-md)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
                  <ShieldCheck size={18} color="#14532D" />
                  <span className="kicker">01 · Identity &amp; Audience Verification</span>
                </div>
                <h3 style={{ fontSize: "22px", marginBottom: "8px" }}>
                  Audit transcripts &amp; comments before spending a dollar.
                </h3>
                <p style={{ margin: 0, fontSize: "14px", color: "var(--ink-secondary)" }}>
                  Every candidate YouTuber or newsletter is audited via YouTube Data API v3 and
                  transcript extraction to measure human authenticity and buyer density. At
                  execution, legal identity and email ownership are locked via 6-digit OTP
                  attestation.
                </p>
              </div>

              <div style={{ padding: "24px", border: "1px solid var(--border-hairline)", borderRadius: "var(--radius-md)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
                  <FileCheck2 size={18} color="#14532D" />
                  <span className="kicker">02 · Zero-Signup Contract &amp; E-Sign Room</span>
                </div>
                <h3 style={{ fontSize: "22px", marginBottom: "8px" }}>
                  Plain-English 1-page B2B agreements — no DocuSign or account required.
                </h3>
                <p style={{ margin: 0, fontSize: "14px", color: "var(--ink-secondary)" }}>
                  Busy engineers and niche publishers won’t sign up for a marketplace just to review
                  a sponsorship. Send one private Deal Room link with native talking points, 48-hour
                  factual accuracy review, explicit B2B clipping/usage rights, and ESIGN-compliant
                  PDF execution.
                </p>
              </div>

              <div style={{ padding: "24px", border: "1px solid var(--border-hairline)", borderRadius: "var(--radius-md)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
                  <Radio size={18} color="#14532D" />
                  <span className="kicker">03 · Follow-Up Operations &amp; Live Video Tracking</span>
                </div>
                <h3 style={{ fontSize: "22px", marginBottom: "8px" }}>
                  Nothing stalls between signature, publish, and attributed demos.
                </h3>
                <p style={{ margin: 0, fontSize: "14px", color: "var(--ink-secondary)" }}>
                  Track every deal from vetted → signed → factual check → live. Kollaborate surfaces
                  overdue follow-ups automatically, queries the published YouTube video for live
                  views, verifies your tracked description link, and flags buyer questions right in
                  the comments.
                </p>
              </div>

              <div style={{ padding: "24px", border: "1px solid var(--border-hairline)", borderRadius: "var(--radius-md)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
                  <Terminal size={18} color="#14532D" />
                  <span className="kicker">04 · AI-Native &amp; MCP Server Included</span>
                </div>
                <h3 style={{ fontSize: "22px", marginBottom: "8px" }}>
                  Operate campaigns from the web desk — or directly from your AI agent.
                </h3>
                <p style={{ margin: 0, fontSize: "14px", color: "var(--ink-secondary)" }}>
                  Built API- and MCP-first at <code className="font-mono">/api/mcp</code> so Claude,
                  Cursor, or autonomous B2B workflows can audit voices, spin up Deal Rooms, check
                  follow-ups, and pull campaign ROI programmatically. Automated escrow payouts and
                  SMS/WhatsApp approvals plug directly into the same engine as volume scales.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Platform Capabilities Snapshot (Marketing Vision + Live Today) */}
        <section style={{ padding: "64px 0 32px" }}>
          <div className="container">
            <div className="grid-2" style={{ gap: "28px", alignItems: "start" }}>
              <div>
                <span className="kicker">Built for One-Operator Leverage</span>
                <h2 className="section-title" style={{ marginTop: "8px" }}>
                  Designed for high-LTV B2B, industrial &amp; technical verticals.
                </h2>
                <p style={{ color: "var(--ink-secondary)", marginTop: "12px" }}>
                  Whether you sell chemical plant automation, precision ag software, construction
                  fleet ops, or developer infrastructure, two or three qualified demos pay for an
                  entire creator campaign ten times over.
                </p>
                <div style={{ display: "grid", gap: "10px", marginTop: "20px", fontSize: "14px" }}>
                  {[
                    "Client Campaign Portal (/c/[token]) for 1-click shortlist approval & live ROI",
                    "Automated YouTube view snapshots, link checks & comment buyer-question radar",
                    "Built-in ESIGN PDF contracts with SHA-256 tamper-evident audit certificates",
                    "Represent Me opt-in for accredited voices — automated payouts & escrow rails ready",
                  ].map((item) => (
                    <div key={item} style={{ display: "flex", gap: "10px", alignItems: "flex-start" }}>
                      <CheckCircle2 size={16} color="#14532D" style={{ marginTop: "3px", flexShrink: 0 }} />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="sheet" style={{ padding: "24px" }}>
                <span className="kicker">Live MCP Endpoint · /api/mcp</span>
                <p style={{ fontSize: "13.5px", color: "var(--ink-secondary)", margin: "8px 0 14px" }}>
                  Connect your AI assistant directly to Kollaborate’s Streamable HTTP MCP server:
                </p>
                <pre
                  className="font-mono"
                  style={{
                    background: "var(--bg-subtle)",
                    border: "1px solid var(--border-hairline)",
                    borderRadius: "var(--radius-sm)",
                    padding: "14px",
                    fontSize: "12px",
                    overflowX: "auto",
                    margin: 0,
                    lineHeight: 1.55,
                  }}
                >
{`{
  "mcpServers": {
    "kollaborate": {
      "url": "https://kollaborate.co/api/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_API_KEY"
      }
    }
  }
}

// Exposed tools:
// • analyze_brand_url
// • audit_voice_channel
// • create_campaign / list_campaigns
// • create_deal_room
// • list_followups
// • verify_published_video`}
                </pre>
              </div>
            </div>
          </div>
        </section>

        {/* Dual Intake Forms */}
        <section style={{ padding: "32px 0 16px" }}>
          <div className="container">
            <IntakeForms />
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div
          className="container"
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
          }}
        >
          <div>
            <strong style={{ color: "var(--ink-primary)", fontFamily: "var(--font-serif)" }}>
              Kollaborate
            </strong>{" "}
            · Verified B2B Distribution Infrastructure
          </div>
          <div style={{ display: "flex", gap: "18px" }}>
            <Link href="/ops">Operator Desk</Link>
            <Link href="/c/apexflow-chem-q2">Sample Client Portal</Link>
            <Link href="/d/apexflow-alex-controls">Sample Deal Room</Link>
            <Link href="/api/mcp">MCP Manifest</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
