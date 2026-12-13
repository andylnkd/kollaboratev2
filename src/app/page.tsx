import Link from "next/link";
import { ArrowRight, CheckCircle2, FileCheck2, Radio, ShieldCheck } from "lucide-react";
import Navbar from "@/components/Navbar";
import UrlAnalyzerDemo from "@/components/UrlAnalyzerDemo";
import IntakeForms from "@/components/IntakeForms";

export default function HomePage() {
  return (
    <div>
      <Navbar />

      <main>
        {/* Hero — 100% focused on the B2B Brand Buyer */}
        <section style={{ padding: "64px 0 44px" }}>
          <div className="container">
            <div className="split-main-aside" style={{ gap: "48px", alignItems: "center" }}>
              <div>
                <span className="kicker">Verified B2B Sponsorships</span>
                <h1 className="hero-title">
                  Reach technical decision-makers through the voices they already trust.
                </h1>
                <p className="lead-copy" style={{ marginTop: "20px" }}>
                  Kollaborate runs end-to-end YouTube and industry-voice sponsorships for B2B tech,
                  industrial automation, and high-LTV services—auditing real viewer buying intent
                  before you spend a dollar, handling contracts, and tracking attributed demos.
                </p>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", marginTop: "28px" }}>
                  <Link href="#start" className="btn btn-primary">
                    Request Your Pilot Shortlist
                    <ArrowRight size={15} />
                  </Link>
                  <Link href="/sign-up" className="btn btn-secondary">
                    Sign In to Get Started
                  </Link>
                  <Link href="#strategy-preview" className="btn btn-ghost">
                    Preview Your Strategy
                  </Link>
                </div>

                <p
                  className="font-mono"
                  style={{
                    marginTop: "16px",
                    fontSize: "12px",
                    color: "var(--ink-muted)",
                  }}
                >
                  1-click Google sign-in · No agency retainers · Proof before you pay
                </p>
              </div>

              {/* Editorial Proof Card: Concrete B2B Outcome */}
              <aside className="sheet" style={{ padding: "28px" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "10px",
                    marginBottom: "14px",
                  }}
                >
                  <span className="kicker">Field Case · Plant Automation</span>
                  <span className="badge badge-verified">96/100 Buyer Density</span>
                </div>

                <h2 style={{ fontSize: "21px", lineHeight: 1.25 }}>
                  Why a 10,000-subscriber controls engineer outperforms a 500k tech channel.
                </h2>
                <p style={{ fontSize: "13.5px", color: "var(--ink-secondary)", margin: "10px 0 16px" }}>
                  Before any pitch goes out, we inspect recent transcripts and viewer comments to
                  confirm working engineers are asking active buying questions—not bots or students.
                </p>

                <div
                  className="sheet-subtle"
                  style={{ padding: "14px", fontSize: "13px", marginBottom: "18px" }}
                >
                  <span className="kicker-muted">Verbatim Viewer Comment Captured</span>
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
                  <span
                    className="font-mono"
                    style={{ fontSize: "11px", color: "var(--accent-forest)" }}
                  >
                    — Dan_ControlsEng · Verified Buyer Signal
                  </span>
                </div>

                <div className="grid-3" style={{ gap: "10px" }}>
                  <div>
                    <div className="kicker-muted">Views</div>
                    <div className="font-serif" style={{ fontSize: "24px", marginTop: "2px" }}>
                      6,420
                    </div>
                  </div>
                  <div>
                    <div className="kicker-muted">Verified Clicks</div>
                    <div className="font-serif" style={{ fontSize: "24px", marginTop: "2px" }}>
                      114
                    </div>
                  </div>
                  <div>
                    <div className="kicker-muted">Plant Demos</div>
                    <div className="font-serif" style={{ fontSize: "24px", marginTop: "2px" }}>
                      4
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </section>

        {/* Pulled Up Higher: Interactive Strategy Preview */}
        <section style={{ padding: "8px 0 36px" }}>
          <div className="container">
            <UrlAnalyzerDemo />
          </div>
        </section>

        {/* Pulled Up Higher: Primary Lead & Shortlist Capture */}
        <section style={{ padding: "8px 0 56px" }}>
          <div className="container">
            <IntakeForms />
          </div>
        </section>

        {/* How It Works — 3 Clean Buyer Steps */}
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
            <div style={{ maxWidth: "660px", marginBottom: "36px" }}>
              <span className="kicker">How Kollaborate Works</span>
              <h2 className="section-title" style={{ marginTop: "8px" }}>
                Audience proof first. Turnkey execution from shortlist to booked demos.
              </h2>
            </div>

            <div className="grid-3" style={{ gap: "22px" }}>
              <div
                style={{
                  padding: "24px",
                  border: "1px solid var(--border-hairline)",
                  borderRadius: "var(--radius-md)",
                  background: "var(--bg-paper)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
                  <ShieldCheck size={17} color="#14532D" />
                  <span className="kicker">01 · Verify Audience</span>
                </div>
                <h3 style={{ fontSize: "21px", marginBottom: "8px" }}>
                  Audit transcripts &amp; comments before spending a dollar.
                </h3>
                <p style={{ margin: 0, fontSize: "14px", color: "var(--ink-secondary)" }}>
                  We shortlist niche YouTubers and trade practitioners whose viewers are actively
                  troubleshooting and buying in your category—never vanity reach.
                </p>
              </div>

              <div
                style={{
                  padding: "24px",
                  border: "1px solid var(--border-hairline)",
                  borderRadius: "var(--radius-md)",
                  background: "var(--bg-paper)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
                  <FileCheck2 size={17} color="#14532D" />
                  <span className="kicker">02 · Execute Cleanly</span>
                </div>
                <h3 style={{ fontSize: "21px", marginBottom: "8px" }}>
                  Approve your shortlist. We handle outreach, contracts &amp; QA.
                </h3>
                <p style={{ margin: 0, fontSize: "14px", color: "var(--ink-secondary)" }}>
                  Every partner signs a plain-English 1-page B2B agreement with 48-hour factual
                  review, explicit clipping rights, and zero back-and-forth for your team.
                </p>
              </div>

              <div
                style={{
                  padding: "24px",
                  border: "1px solid var(--border-hairline)",
                  borderRadius: "var(--radius-md)",
                  background: "var(--bg-paper)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
                  <Radio size={17} color="#14532D" />
                  <span className="kicker">03 · Measure Pipeline</span>
                </div>
                <h3 style={{ fontSize: "21px", marginBottom: "8px" }}>
                  Track live views, buyer comments &amp; attributed demos.
                </h3>
                <p style={{ margin: 0, fontSize: "14px", color: "var(--ink-secondary)" }}>
                  Monitor every live placement in your private client portal—with verified tracked
                  links, live view snapshots, and real buyer questions flagged automatically.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Built For High-LTV B2B + Simple Pilot Model */}
        <section style={{ padding: "56px 0 24px" }}>
          <div className="container">
            <div className="grid-2" style={{ gap: "28px", alignItems: "stretch" }}>
              <div className="sheet" style={{ padding: "28px", display: "grid", gap: "14px" }}>
                <span className="kicker">Who We Work With</span>
                <h2 style={{ fontSize: "26px", lineHeight: 1.2 }}>
                  Built for high-LTV B2B, industrial &amp; technical teams.
                </h2>
                <p style={{ margin: 0, fontSize: "14.5px", color: "var(--ink-secondary)" }}>
                  When a single closed customer is worth $15k–$250k+, two or three qualified demos
                  pay for an entire sponsorship campaign ten times over.
                </p>
                <div style={{ display: "grid", gap: "9px", fontSize: "14px", marginTop: "4px" }}>
                  {[
                    "Industrial, agricultural & construction automation vendors",
                    "Vertical AI, DevTools, security & B2B SaaS startups",
                    "High-ticket B2B engineering, advisory & systems integrators",
                  ].map((item) => (
                    <div key={item} style={{ display: "flex", gap: "9px", alignItems: "flex-start" }}>
                      <CheckCircle2
                        size={15}
                        color="#14532D"
                        style={{ marginTop: "3px", flexShrink: 0 }}
                      />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div
                className="sheet"
                style={{
                  padding: "28px",
                  display: "grid",
                  gap: "14px",
                  background: "var(--bg-tint)",
                  borderColor: "#c5decb",
                }}
              >
                <span className="kicker">How Pricing Works</span>
                <h2 style={{ fontSize: "26px", lineHeight: 1.2 }}>
                  Start with a focused 3-voice pilot—not an annual retainer.
                </h2>
                <p style={{ margin: 0, fontSize: "14.5px", color: "var(--ink-secondary)" }}>
                  Traditional agencies charge $15k–$30k/month before a single video goes live. With
                  Kollaborate, you review the verified shortlist first, approve every creator, and
                  only fund placements you sign off on.
                </p>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "6px" }}>
                  <Link href="/sign-up" className="btn btn-primary btn-sm">
                    Sign In to Get Started <ArrowRight size={13} />
                  </Link>
                  <Link href="/blog" className="btn btn-secondary btn-sm">
                    Read Field Notes
                  </Link>
                </div>
              </div>
            </div>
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
            · Verified B2B Sponsorships
          </div>
          <div style={{ display: "flex", gap: "20px", flexWrap: "wrap" }}>
            <Link href="/#how-it-works">How It Works</Link>
            <Link href="/blog">Field Notes</Link>
            <Link href="/sign-in">Sign In</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
