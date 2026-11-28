"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";

export default function IntakeForms() {
  const [mode, setMode] = useState<"brand" | "voice_represent_me">("brand");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [url, setUrl] = useState("");
  const [companyOrChannel, setCompanyOrChannel] = useState("");
  const [budgetOrRate, setBudgetOrRate] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: mode,
          name,
          email,
          url,
          companyOrChannel,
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
      setCompanyOrChannel("");
      setBudgetOrRate("");
      setNotes("");
    } catch {
      setError("Network error submitting request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="start" className="sheet" style={{ padding: "32px" }}>
      <div className="split-main-aside">
        <div>
          <span className="kicker">Work With Kollaborate</span>
          <h2 className="section-title" style={{ marginTop: "8px", fontSize: "30px" }}>
            {mode === "brand"
              ? "Request a vetted shortlist for your B2B campaign."
              : "Let Kollaborate represent your technical channel."}
          </h2>
          <p style={{ color: "var(--ink-secondary)", marginTop: "12px", fontSize: "14.5px" }}>
            {mode === "brand"
              ? "Tell us your product and target decision-makers. We audit candidate YouTubers, trade newsletters, and domain operators for real buyer density, handle the 1-page agreement, and track views, clicks, and booked demos."
              : "Keep publishing. We bring vetted B2B tech, industrial, and professional services sponsors that match your audience, negotiate fair base + performance terms, handle 1-page paperwork, and take a cut only when you get paid."}
          </p>

          <div className="tab-bar" style={{ marginTop: "22px", borderBottom: "none", paddingBottom: 0 }}>
            <button
              type="button"
              className={`tab-btn ${mode === "brand" ? "tab-btn-active" : ""}`}
              onClick={() => {
                setMode("brand");
                setSubmitted(false);
              }}
            >
              For B2B Brands
            </button>
            <button
              type="button"
              className={`tab-btn ${mode === "voice_represent_me" ? "tab-btn-active" : ""}`}
              onClick={() => {
                setMode("voice_represent_me");
                setSubmitted(false);
              }}
            >
              Represent Me (For Voices)
            </button>
          </div>
        </div>

        <div>
          {submitted ? (
            <div className="callout callout-success" style={{ padding: "22px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 600 }}>
                <CheckCircle2 size={18} />
                {mode === "brand" ? "Campaign shortlist request logged" : "Represent Me profile received"}
              </div>
              <p style={{ margin: "8px 0 0", fontSize: "13.5px" }}>
                We’ve recorded your details in the Kollaborate Operator Desk and will follow up directly with your first vetted shortlist or offer.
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
                    {mode === "brand" ? "Company Website" : "YouTube / Newsletter URL"}
                  </label>
                  <input
                    id="lead-url"
                    className="input"
                    required
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder={
                      mode === "brand" ? "https://yourcompany.com" : "https://youtube.com/@yourchannel"
                    }
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="lead-budget">
                    {mode === "brand" ? "Monthly / Campaign Budget" : "Minimum Floor Rate"}
                  </label>
                  <input
                    id="lead-budget"
                    className="input"
                    value={budgetOrRate}
                    onChange={(e) => setBudgetOrRate(e.target.value)}
                    placeholder={mode === "brand" ? "$3,000 – $10,000" : "$1,000 / integration"}
                  />
                </div>
              </div>

              <div>
                <label className="field-label" htmlFor="lead-notes">
                  {mode === "brand"
                    ? "Who is your target buyer & what pitch format do you want?"
                    : "What topics/industries does your audience trust you on?"}
                </label>
                <textarea
                  id="lead-notes"
                  className="textarea"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    mode === "brand"
                      ? "e.g., Chemical plant controls engineers — looking for 3-min technical walkthroughs, no hype."
                      : "e.g., PLC programming, SCADA retrofits, industrial reliability, precision agriculture."
                  }
                />
              </div>

              {error && <div className="callout callout-error">{error}</div>}

              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting
                  ? "Submitting..."
                  : mode === "brand"
                  ? "Request Vetted Voice Shortlist"
                  : "Join Represent Me"}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
