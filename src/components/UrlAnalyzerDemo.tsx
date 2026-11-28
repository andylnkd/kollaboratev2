"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Loader2, ShieldAlert, Sparkles } from "lucide-react";
import type { BrandAnalysisResult } from "@/services/analyzer";

const PRESETS = [
  {
    label: "Chemical Plant Automation",
    url: "https://apexflow.industrial",
    goal: "Reach controls engineers & reliability directors at chemical plants",
  },
  {
    label: "Agricultural Fleet AI",
    url: "https://harvestops.ag",
    goal: "Reach commercial farm operations managers (2,000+ acres)",
  },
  {
    label: "Construction Jobsite Ops",
    url: "https://sitepulse.construction",
    goal: "Reach VPs of Ops and heavy civil fleet directors",
  },
];

export default function UrlAnalyzerDemo() {
  const router = useRouter();
  const [url, setUrl] = useState("https://apexflow.industrial");
  const [goal, setGoal] = useState(
    "Reach controls engineers & plant managers at specialty chemical plants"
  );
  const [loading, setLoading] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BrandAnalysisResult | null>(null);

  async function runAnalysis(targetUrl = url, targetGoal = goal) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: targetUrl, goal: targetGoal }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not analyze that URL.");
        return;
      }
      setResult(data);
    } catch {
      setError("Network error while analyzing URL.");
    } finally {
      setLoading(false);
    }
  }

  async function launchAsCampaign() {
    if (!result) return;
    setLaunching(true);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandName: result.brandName,
          brandUrl: result.brandUrl,
          industry: result.industry,
          productSummary: result.productSummary,
          targetBuyer: result.targetBuyer,
          pitchStyle: result.recommendedPitchStyle,
          ctaGoal: "Book 15-minute technical demo or download ROI sheet",
          doSay: result.doSay,
          neverSay: result.neverSay,
          budgetCents: 500000,
        }),
      });
      const data = await res.json();
      if (res.ok && data.campaign?.id) {
        router.push(`/ops/campaigns/${data.campaign.id}`);
      }
    } finally {
      setLaunching(false);
    }
  }

  return (
    <section id="strategy-preview" className="sheet" style={{ padding: "32px" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "baseline",
          gap: "12px",
          marginBottom: "18px",
        }}
      >
        <div>
          <span className="kicker">Value Before Signup — Live Strategy Preview</span>
          <h2 className="section-title" style={{ marginTop: "6px", fontSize: "28px" }}>
            Paste your website. See your exact B2B pitch style &amp; voice matches.
          </h2>
        </div>
        <span className="font-mono" style={{ fontSize: "12px", color: "var(--ink-muted)" }}>
          No login required
        </span>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runAnalysis();
        }}
        style={{ display: "grid", gap: "12px" }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.3fr) auto",
            gap: "10px",
          }}
        >
          <input
            id="analyzer-url"
            className="input"
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://yourcompany.com"
            required
          />
          <input
            id="analyzer-goal"
            className="input"
            type="text"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="Target buyer (e.g., chemical plant reliability directors)"
          />
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? (
              <>
                <Loader2 size={15} /> Analyzing...
              </>
            ) : (
              <>
                <Sparkles size={15} /> Generate Brief
              </>
            )}
          </button>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "12px", color: "var(--ink-muted)" }}>Try an example:</span>
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ border: "1px solid var(--border-hairline)", fontSize: "12px" }}
              onClick={() => {
                setUrl(p.url);
                setGoal(p.goal);
                runAnalysis(p.url, p.goal);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <div className="callout callout-error" style={{ marginTop: "16px" }}>
          {error}
        </div>
      )}

      {result && (
        <div style={{ marginTop: "26px", paddingTop: "24px", borderTop: "1px solid var(--border-hairline)" }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              marginBottom: "18px",
            }}
          >
            <div>
              <span className="badge badge-verified">{result.industry}</span>
              <h3 style={{ fontSize: "24px", marginTop: "8px" }}>{result.brandName}</h3>
              <p style={{ margin: "4px 0 0", color: "var(--ink-secondary)", fontSize: "14px" }}>
                {result.productSummary}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={launchAsCampaign}
              disabled={launching}
            >
              {launching ? "Creating Campaign..." : "Open in Operator Desk"}
              <ArrowRight size={15} />
            </button>
          </div>

          <div className="grid-2" style={{ gap: "18px", marginBottom: "22px" }}>
            <div className="sheet-subtle" style={{ padding: "18px" }}>
              <span className="kicker-muted">Target Buyer &amp; Specific Pitch Style</span>
              <p style={{ margin: "8px 0 10px", fontSize: "14px", fontWeight: 600 }}>
                {result.targetBuyer}
              </p>
              <p style={{ margin: 0, fontSize: "13.5px", color: "var(--ink-secondary)" }}>
                <strong>Recommended Format:</strong> {result.recommendedPitchStyle}
              </p>
            </div>

            <div className="sheet-subtle" style={{ padding: "18px" }}>
              <span className="kicker-muted">Technical &amp; Compliance Guardrails</span>
              <ul
                style={{
                  margin: "8px 0 0",
                  paddingLeft: "0",
                  listStyle: "none",
                  display: "grid",
                  gap: "6px",
                  fontSize: "13px",
                }}
              >
                {result.doSay.slice(0, 2).map((item) => (
                  <li key={item} style={{ display: "flex", gap: "8px", color: "var(--accent-forest)" }}>
                    <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: "3px" }} />
                    <span>{item}</span>
                  </li>
                ))}
                {result.neverSay.slice(0, 2).map((item) => (
                  <li key={item} style={{ display: "flex", gap: "8px", color: "var(--accent-danger)" }}>
                    <ShieldAlert size={15} style={{ flexShrink: 0, marginTop: "3px" }} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <span className="kicker">Recommended Niche Voice Archetypes &amp; Native Angles</span>
          <div className="grid-3" style={{ marginTop: "12px" }}>
            {result.suggestedVoices.map((v) => (
              <div
                key={v.archetype}
                style={{
                  border: "1px solid var(--border-hairline)",
                  borderRadius: "var(--radius-md)",
                  padding: "16px",
                  background: "var(--bg-surface)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "8px",
                    marginBottom: "8px",
                  }}
                >
                  <span className="badge">{v.platform}</span>
                  <span className="font-mono" style={{ fontSize: "11.5px", color: "var(--ink-muted)" }}>
                    {v.idealSubRange}
                  </span>
                </div>
                <h4 style={{ margin: "0 0 6px", fontSize: "15px", fontWeight: 600 }}>
                  {v.archetype}
                </h4>
                <p style={{ margin: "0 0 10px", fontSize: "13px", color: "var(--ink-secondary)" }}>
                  {v.whyAudienceConverts}
                </p>
                <div
                  style={{
                    borderTop: "1px solid var(--border-hairline)",
                    paddingTop: "10px",
                    fontSize: "12.5px",
                    color: "var(--ink-primary)",
                  }}
                >
                  <strong style={{ color: "var(--accent-forest)" }}>Native angle:</strong>{" "}
                  {v.sampleNativeAngle}
                </div>
                <div
                  className="font-mono"
                  style={{ marginTop: "10px", fontSize: "11.5px", color: "var(--ink-muted)" }}
                >
                  Est. clearing rate: {v.estRateRange}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
