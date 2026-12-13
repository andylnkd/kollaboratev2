"use client";

import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";

export default function IntakeForms() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [url, setUrl] = useState("");
  const [budgetOrRate, setBudgetOrRate] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function handlePrefill(e: Event) {
      const detail = (e as CustomEvent<{ url?: string; notes?: string }>).detail;
      if (detail?.url) setUrl(detail.url);
      if (detail?.notes) setNotes(detail.notes);
      setSubmitted(false);
    }
    window.addEventListener("kollaborate:prefill-brand-intake", handlePrefill);
    return () => window.removeEventListener("kollaborate:prefill-brand-intake", handlePrefill);
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "brand",
          name,
          email,
          url,
          budgetOrRate,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Please check the form fields.");
        return;
      }
      setSubmitted(true);
      setName("");
      setEmail("");
      setUrl("");
      setBudgetOrRate("");
      setNotes("");
    } catch {
      setError("Network error submitting request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="start" className="sheet" style={{ padding: "36px" }}>
      <div className="split-main-aside" style={{ alignItems: "start" }}>
        <div>
          <span className="kicker">Start With Proof</span>
          <h2 className="section-title" style={{ marginTop: "8px", fontSize: "32px" }}>
            Get a vetted voice shortlist for your product.
          </h2>
          <p style={{ color: "var(--ink-secondary)", marginTop: "12px", fontSize: "15px" }}>
            Tell us what you sell and who signs the check. Within 48 hours we’ll send a concrete
            shortlist of niche YouTube channels and industry voices—complete with verbatim viewer
            buying questions—before you commit a dollar.
          </p>

          <ul
            style={{
              listStyle: "none",
              padding: 0,
              margin: "22px 0 0",
              display: "grid",
              gap: "10px",
              fontSize: "13.5px",
              color: "var(--ink-secondary)",
            }}
          >
            {[
              "Real YouTube transcript & comment buyer-density verification",
              "No $20k/mo agency retainer — start with a focused 3-voice pilot",
              "Plain-English 1-page contracts, factual review & tracked demo ROI",
            ].map((item) => (
              <li key={item} style={{ display: "flex", gap: "8px", alignItems: "flex-start" }}>
                <CheckCircle2
                  size={15}
                  color="#14532D"
                  style={{ marginTop: "3px", flexShrink: 0 }}
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          {submitted ? (
            <div className="callout callout-success" style={{ padding: "24px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 600 }}>
                <CheckCircle2 size={18} />
                Shortlist request received
              </div>
              <p style={{ margin: "8px 0 0", fontSize: "13.5px" }}>
                We’re auditing candidate channels for your market and will email your verified
                shortlist with viewer proof within 48 hours.
              </p>
            </div>
          ) : (
            <form onSubmit={onSubmit} style={{ display: "grid", gap: "12px" }}>
              <div className="grid-2" style={{ gap: "12px" }}>
                <div>
                  <label className="field-label" htmlFor="lead-name">
                    Your Name
                  </label>
                  <input
                    id="lead-name"
                    className="input"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="lead-email">
                    Work Email
                  </label>
                  <input
                    id="lead-email"
                    className="input"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@company.com"
                  />
                </div>
              </div>

              <div className="grid-2" style={{ gap: "12px" }}>
                <div>
                  <label className="field-label" htmlFor="lead-url">
                    Company Website
                  </label>
                  <input
                    id="lead-url"
                    className="input"
                    required
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://yourcompany.com"
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="lead-budget">
                    Target Pilot Budget
                  </label>
                  <input
                    id="lead-budget"
                    className="input"
                    value={budgetOrRate}
                    onChange={(e) => setBudgetOrRate(e.target.value)}
                    placeholder="$3,000 – $10,000"
                  />
                </div>
              </div>

              <div>
                <label className="field-label" htmlFor="lead-notes">
                  Who is your target buyer &amp; what are you selling?
                </label>
                <textarea
                  id="lead-notes"
                  className="textarea"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., Chemical plant controls engineers — looking for 3-minute technical walkthroughs, no scripted hype."
                />
              </div>

              {error && <div className="callout callout-error">{error}</div>}

              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? "Submitting..." : "Request Verified Voice Shortlist"}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
