"use client";

import { useRef, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  Loader2,
  Mail,
  MessageSquare,
  PlayCircle,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { EnrichedDeal } from "@/db/repository";
import { formatCurrency, formatNumber } from "@/lib/format";

interface Props {
  initialDeal: EnrichedDeal;
  appUrl: string;
}

export default function DealRoomClient({ initialDeal, appUrl }: Props) {
  const [deal, setDeal] = useState<EnrichedDeal>(initialDeal);
  const [copied, setCopied] = useState<string | null>(null);

  // ESIGN state
  const [legalName, setLegalName] = useState(deal.voice.legalName || deal.voice.name || "");
  const [entityName, setEntityName] = useState(deal.voice.entityName || "");
  const [email, setEmail] = useState(deal.voice.contactEmail || "");
  const [billingAddress, setBillingAddress] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [sigMode, setSigMode] = useState<"typed" | "drawn">("typed");
  const [signatureText, setSignatureText] = useState(deal.voice.legalName || deal.voice.name || "");
  const [representMe, setRepresentMe] = useState(deal.voice.representMeEnabled);
  const [floorRateDollars, setFloorRateDollars] = useState(
    deal.voice.floorRateCents ? String(Math.round(deal.voice.floorRateCents / 100)) : "1000"
  );
  const [otpLoading, setOtpLoading] = useState(false);
  const [signLoading, setSignLoading] = useState(false);
  const [signError, setSignError] = useState<string | null>(null);

  // Counter-offer state
  const [showCounter, setShowCounter] = useState(false);
  const [counterNote, setCounterNote] = useState("");
  const [counterSaving, setCounterSaving] = useState(false);

  // Draft & Live Video submission state
  const [draftUrl, setDraftUrl] = useState(deal.draftSubmissionUrl || "");
  const [draftNotes, setDraftNotes] = useState(deal.draftNotes || "");
  const [draftSaving, setDraftSaving] = useState(false);
  const [videoUrl, setVideoUrl] = useState(deal.liveVideoUrl || "");
  const [verifyingVideo, setVerifyingVideo] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Drawn signature canvas
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const trackingUrl = `${appUrl}/go/${deal.trackingCode}`;
  const isSigned = Boolean(deal.signerAudit);

  function copyText(key: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 1800);
  }

  function startDraw(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    drawingRef.current = true;
    ctx.strokeStyle = "#141413";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  }

  function moveDraw(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  }

  function endDraw() {
    drawingRef.current = false;
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  async function requestOtp() {
    setSignError(null);
    if (!email.includes("@")) {
      setSignError("Enter a valid email address first.");
      return;
    }
    setOtpLoading(true);
    try {
      const res = await fetch(`/api/deals/${deal.magicToken}/otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSignError(data.error || "Could not send verification code.");
        return;
      }
      setOtpSent(true);
      if (data.devPreviewCode) {
        setDevPreviewCode(data.devPreviewCode);
        setOtpCode(data.devPreviewCode);
      }
    } finally {
      setOtpLoading(false);
    }
  }

  async function executeSignature(e: React.FormEvent) {
    e.preventDefault();
    setSignError(null);
    setSignLoading(true);
    try {
      const signatureDataUrl =
        sigMode === "drawn" && canvasRef.current
          ? canvasRef.current.toDataURL("image/png")
          : undefined;

      const res = await fetch(`/api/deals/${deal.magicToken}/sign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          legalName,
          entityName: entityName || undefined,
          email,
          billingAddress,
          otpCode,
          signatureText: signatureText || legalName,
          signatureMode: sigMode,
          signatureDataUrl,
          representMeEnabled: representMe,
          floorRateCents: Math.max(0, Math.round(Number(floorRateDollars || 0) * 100)),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSignError(data.error || "Could not execute agreement.");
        return;
      }
      setDeal(data.deal);
      setActionMsg("Agreement executed electronically. Signed PDF & Audit Certificate ready.");
    } finally {
      setSignLoading(false);
    }
  }

  async function submitCounterOffer(e: React.FormEvent) {
    e.preventDefault();
    setCounterSaving(true);
    try {
      const res = await fetch(`/api/deals/${deal.magicToken}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "counter_offer", note: counterNote }),
      });
      const data = await res.json();
      if (res.ok && data.deal) {
        setDeal(data.deal);
        setCounterNote("");
        setShowCounter(false);
        setActionMsg("Adjustment note sent to sponsor.");
      }
    } finally {
      setCounterSaving(false);
    }
  }

  async function submitDraft(e: React.FormEvent) {
    e.preventDefault();
    setDraftSaving(true);
    try {
      const res = await fetch(`/api/deals/${deal.magicToken}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "submit_draft", draftUrl, notes: draftNotes }),
      });
      const data = await res.json();
      if (res.ok && data.deal) {
        setDeal(data.deal);
        setActionMsg(
          `Draft submitted for ${deal.contractTerms.factualReviewHours}h technical accuracy review.`
        );
      }
    } finally {
      setDraftSaving(false);
    }
  }

  async function verifyLiveVideo(e: React.FormEvent) {
    e.preventDefault();
    setVerifyingVideo(true);
    setActionMsg(null);
    try {
      const res = await fetch(`/api/deals/${deal.magicToken}/verify-video`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMsg(data.error || "Could not verify video.");
        return;
      }
      setDeal(data.deal);
      setActionMsg(
        `YouTube video verified (${formatNumber(data.verification.viewCount)} views). Description link: ${
          data.verification.linkPresent ? "Confirmed" : "Not detected yet"
        }.`
      );
    } finally {
      setVerifyingVideo(false);
    }
  }

  async function toggleRepresentMePostSign(next: boolean) {
    setRepresentMe(next);
    const res = await fetch(`/api/deals/${deal.magicToken}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "toggle_represent_me",
        enabled: next,
        floorRateCents: Math.max(0, Math.round(Number(floorRateDollars || 0) * 100)),
      }),
    });
    const data = await res.json();
    if (res.ok && data.deal) {
      setDeal(data.deal);
    }
  }

  return (
    <div style={{ display: "grid", gap: "24px" }}>
      {/* Deal Header */}
      <div className="sheet" style={{ padding: "28px 32px" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "16px",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <span className="kicker">Kollaborate Magic Deal Room · Zero Signup</span>
              <span className={`badge ${isSigned ? "badge-verified" : "badge-warn"}`}>
                {isSigned ? "Executed & Accredited" : deal.stage.replace("_", " ")}
              </span>
            </div>
            <h1 style={{ fontSize: "34px", marginTop: "8px", lineHeight: 1.12 }}>
              {deal.campaign.brandName} × {deal.voice.name}
            </h1>
            <p style={{ margin: "6px 0 0", color: "var(--ink-secondary)", fontSize: "14.5px" }}>
              {deal.contractTerms.deliverableFormat} · Target Publish:{" "}
              <strong>{deal.contractTerms.publishDeadline}</strong>
            </p>
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <a
              href={`/api/deals/${deal.magicToken}/pdf`}
              className="btn btn-secondary btn-sm"
            >
              <Download size={14} />
              {isSigned ? "Download Signed PDF" : "Download Draft PDF"}
            </a>
            {!isSigned && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ border: "1px solid var(--border-hairline)" }}
                onClick={() => setShowCounter(!showCounter)}
              >
                <MessageSquare size={14} /> Request Term Tweak
              </button>
            )}
          </div>
        </div>

        {/* Commercial Terms Strip */}
        <div className="grid-4" style={{ marginTop: "22px" }}>
          <div className="metric-cell" style={{ padding: "14px 16px" }}>
            <div className="kicker-muted">Base Fee</div>
            <div className="metric-value" style={{ fontSize: "24px" }}>
              {formatCurrency(deal.contractTerms.baseFeeCents)}
            </div>
            <div className="metric-sub">{deal.contractTerms.paymentTerms}</div>
          </div>
          <div className="metric-cell" style={{ padding: "14px 16px" }}>
            <div className="kicker-muted">Performance Bonus</div>
            <div className="metric-value" style={{ fontSize: "24px" }}>
              {deal.contractTerms.performanceBonusCents > 0
                ? `+${formatCurrency(deal.contractTerms.performanceBonusCents)}`
                : "Fixed"}
            </div>
            <div className="metric-sub">
              {deal.contractTerms.performanceBonusCents > 0
                ? `per ${deal.contractTerms.performanceMetric}`
                : "No contingent bonus"}
            </div>
          </div>
          <div className="metric-cell" style={{ padding: "14px 16px" }}>
            <div className="kicker-muted">Factual Review</div>
            <div className="metric-value" style={{ fontSize: "24px" }}>
              {deal.contractTerms.factualReviewHours}h
            </div>
            <div className="metric-sub">Technical accuracy only</div>
          </div>
          <div className="metric-cell" style={{ padding: "14px 16px" }}>
            <div className="kicker-muted">B2B Clipping Rights</div>
            <div className="metric-value" style={{ fontSize: "24px" }}>
              {deal.contractTerms.usageRightsGranted ? "Included" : "Creator Only"}
            </div>
            <div className="metric-sub">
              {deal.contractTerms.usageRightsGranted
                ? "With attribution"
                : "Link-out only"}
            </div>
          </div>
        </div>

        {showCounter && (
          <form
            onSubmit={submitCounterOffer}
            className="sheet-subtle"
            style={{ padding: "16px", marginTop: "18px", display: "grid", gap: "10px" }}
          >
            <label className="field-label" htmlFor="counter-note">
              Need a different publish date, rate, or clause tweak?
            </label>
            <textarea
              id="counter-note"
              className="textarea"
              required
              value={counterNote}
              onChange={(e) => setCounterNote(e.target.value)}
              placeholder="e.g., Can we push publish date by 5 days and adjust base fee to $1,400?"
            />
            <div style={{ display: "flex", gap: "8px" }}>
              <button type="submit" className="btn btn-primary btn-sm" disabled={counterSaving}>
                {counterSaving ? "Sending..." : "Send Adjustment Request"}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowCounter(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {deal.counterOfferNote && !isSigned && (
          <div className="callout callout-warn" style={{ marginTop: "16px" }}>
            <strong>Latest creator note:</strong> {deal.counterOfferNote}
          </div>
        )}

        {actionMsg && (
          <div className="callout callout-success" style={{ marginTop: "16px" }}>
            {actionMsg}
          </div>
        )}
      </div>

      {/* Main Split: Brief + Contract on Left, E-Sign + Execution on Right */}
      <div className="split-main-aside">
        <div style={{ display: "grid", gap: "24px" }}>
          {/* Native-Style Brief & Guardrails */}
          <section className="sheet" style={{ padding: "26px" }}>
            <span className="kicker">01 · Native-Style Brief &amp; Technical Guardrails</span>
            <h2 style={{ fontSize: "24px", marginTop: "6px" }}>
              Written for your audience — zero stiff ad copy.
            </h2>
            <p style={{ fontSize: "14px", color: "var(--ink-secondary)", margin: "8px 0 16px" }}>
              {deal.contractTerms.deliverableDetails}
            </p>

            <div style={{ display: "grid", gap: "10px", marginBottom: "20px" }}>
              {deal.nativeTalkingPoints.map((pt, i) => (
                <div
                  key={pt}
                  className="sheet-subtle"
                  style={{
                    padding: "12px 14px",
                    display: "flex",
                    gap: "12px",
                    fontSize: "13.5px",
                  }}
                >
                  <span
                    className="font-mono"
                    style={{ color: "var(--accent-forest)", fontWeight: 600 }}
                  >
                    0{i + 1}
                  </span>
                  <span>{pt}</span>
                </div>
              ))}
            </div>

            <div className="grid-2" style={{ gap: "14px" }}>
              <div
                style={{
                  padding: "14px",
                  border: "1px solid #c5decb",
                  background: "var(--bg-tint)",
                  borderRadius: "var(--radius-md)",
                }}
              >
                <span className="kicker">Key Technical Truths</span>
                <ul
                  style={{
                    margin: "8px 0 0",
                    padding: 0,
                    listStyle: "none",
                    display: "grid",
                    gap: "6px",
                    fontSize: "12.5px",
                  }}
                >
                  {deal.campaign.doSay.map((item) => (
                    <li key={item} style={{ display: "flex", gap: "6px" }}>
                      <CheckCircle2 size={14} color="#14532D" style={{ marginTop: "3px", flexShrink: 0 }} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div
                style={{
                  padding: "14px",
                  border: "1px solid #f2c6c6",
                  background: "var(--bg-danger)",
                  borderRadius: "var(--radius-md)",
                }}
              >
                <span className="kicker" style={{ color: "var(--accent-danger)" }}>
                  Compliance Guardrails (Never Say)
                </span>
                <ul
                  style={{
                    margin: "8px 0 0",
                    padding: 0,
                    listStyle: "none",
                    display: "grid",
                    gap: "6px",
                    fontSize: "12.5px",
                  }}
                >
                  {deal.campaign.neverSay.map((item) => (
                    <li key={item} style={{ display: "flex", gap: "6px" }}>
                      <ShieldAlert size={14} color="#991B1B" style={{ marginTop: "3px", flexShrink: 0 }} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          {/* 1-Page B2B Sponsorship Contract */}
          <section className="sheet" style={{ padding: "26px" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "14px",
              }}
            >
              <div>
                <span className="kicker">02 · Plain-English B2B Sponsorship Agreement</span>
                <h2 style={{ fontSize: "24px", marginTop: "4px" }}>1-Page Contract</h2>
              </div>
              <a
                href={`/api/deals/${deal.magicToken}/pdf`}
                className="btn btn-secondary btn-sm"
              >
                <Download size={14} /> PDF
              </a>
            </div>

            <div className="contract-paper">{deal.contractBody}</div>
          </section>
        </div>

        {/* Right Column: ESIGN Execution + Tracked Link + Live Verification */}
        <div style={{ display: "grid", gap: "20px" }}>
          {/* ESIGN Block */}
          <section className="sheet" style={{ padding: "24px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <FileCheck2 size={18} color="#14532D" />
              <span className="kicker">03 · Identity Attestation &amp; E-Sign</span>
            </div>

            {isSigned && deal.signerAudit ? (
              <div style={{ marginTop: "14px", display: "grid", gap: "12px" }}>
                <div className="callout callout-success">
                  <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: "6px" }}>
                    <ShieldCheck size={16} /> Executed Electronically (ESIGN)
                  </div>
                  <div style={{ fontSize: "12.5px", marginTop: "6px" }}>
                    Signed by <strong>{deal.signerAudit.legalName}</strong>
                    {deal.signerAudit.entityName ? ` (${deal.signerAudit.entityName})` : ""} via
                    verified email <strong>{deal.signerAudit.email}</strong>.
                  </div>
                </div>

                <div
                  className="sheet-subtle font-mono"
                  style={{ padding: "12px", fontSize: "11.5px", display: "grid", gap: "5px" }}
                >
                  <div>Signed UTC: {new Date(deal.signerAudit.signedAt).toUTCString()}</div>
                  <div>OTP Verified: Yes</div>
                  <div style={{ wordBreak: "break-all" }}>
                    SHA-256: {deal.signerAudit.documentSha256.slice(0, 32)}...
                  </div>
                </div>

                <a
                  href={`/api/deals/${deal.magicToken}/pdf`}
                  className="btn btn-primary"
                  style={{ width: "100%" }}
                >
                  <Download size={15} /> Download Signed Contract + Audit PDF
                </a>

                {/* Post-sign Represent Me Toggle */}
                <div
                  style={{
                    marginTop: "6px",
                    paddingTop: "14px",
                    borderTop: "1px solid var(--border-hairline)",
                  }}
                >
                  <label
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "10px",
                      cursor: "pointer",
                      fontSize: "13px",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={representMe}
                      onChange={(e) => toggleRepresentMePostSign(e.target.checked)}
                      style={{ marginTop: "3px" }}
                    />
                    <span>
                      <strong>Enable “Represent Me”</strong> — bring me vetted B2B sponsors above my
                      floor rate (${floorRateDollars}) and handle contracts automatically.
                    </span>
                  </label>
                </div>
              </div>
            ) : (
              <form
                onSubmit={executeSignature}
                style={{ marginTop: "14px", display: "grid", gap: "12px" }}
              >
                <p style={{ margin: 0, fontSize: "13px", color: "var(--ink-secondary)" }}>
                  Verify your email with a 6-digit code and sign below. No account required.
                </p>

                <div>
                  <label className="field-label" htmlFor="sign-legal-name">
                    Legal Full Name
                  </label>
                  <input
                    id="sign-legal-name"
                    className="input"
                    required
                    value={legalName}
                    onChange={(e) => {
                      setLegalName(e.target.value);
                      if (!signatureText) setSignatureText(e.target.value);
                    }}
                  />
                </div>

                <div>
                  <label className="field-label" htmlFor="sign-entity">
                    Company / LLC Name (Optional)
                  </label>
                  <input
                    id="sign-entity"
                    className="input"
                    value={entityName}
                    onChange={(e) => setEntityName(e.target.value)}
                    placeholder="e.g., Kowalski Controls Media LLC"
                  />
                </div>

                <div>
                  <label className="field-label" htmlFor="sign-address">
                    Billing Address (for invoice / tax record)
                  </label>
                  <input
                    id="sign-address"
                    className="input"
                    required
                    value={billingAddress}
                    onChange={(e) => setBillingAddress(e.target.value)}
                    placeholder="1200 Main St, Houston, TX 77002"
                  />
                </div>

                <div>
                  <label className="field-label" htmlFor="sign-email">
                    Channel / Business Email (OTP Verification)
                  </label>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <input
                      id="sign-email"
                      className="input"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                    />
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ height: "40px" }}
                      onClick={requestOtp}
                      disabled={otpLoading}
                    >
                      {otpLoading ? (
                        <Loader2 size={14} />
                      ) : (
                        <>
                          <Mail size={14} /> {otpSent ? "Resend" : "Send Code"}
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {otpSent && (
                  <div>
                    <label className="field-label" htmlFor="sign-otp">
                      6-Digit Email Verification Code
                    </label>
                    <input
                      id="sign-otp"
                      className="input font-mono"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="123456"
                    />
                    {devPreviewCode && (
                      <div className="field-hint" style={{ color: "var(--accent-forest)" }}>
                        Local dev mode (no RESEND_API_KEY): verification code{" "}
                        <strong className="font-mono">{devPreviewCode}</strong> auto-filled.
                      </div>
                    )}
                  </div>
                )}

                {/* Signature Input Mode */}
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "6px",
                    }}
                  >
                    <label className="field-label" style={{ margin: 0 }}>
                      Electronic Signature
                    </label>
                    <div style={{ display: "flex", gap: "6px" }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${sigMode === "typed" ? "btn-secondary" : "btn-ghost"}`}
                        onClick={() => setSigMode("typed")}
                      >
                        Type
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${sigMode === "drawn" ? "btn-secondary" : "btn-ghost"}`}
                        onClick={() => setSigMode("drawn")}
                      >
                        Draw
                      </button>
                    </div>
                  </div>

                  {sigMode === "typed" ? (
                    <input
                      className="input font-serif"
                      style={{ fontStyle: "italic", fontSize: "20px", padding: "10px 14px" }}
                      required
                      value={signatureText}
                      onChange={(e) => setSignatureText(e.target.value)}
                      placeholder="Type your full legal name"
                    />
                  ) : (
                    <div>
                      <canvas
                        ref={canvasRef}
                        width={360}
                        height={120}
                        className="sig-canvas"
                        onPointerDown={startDraw}
                        onPointerMove={moveDraw}
                        onPointerUp={endDraw}
                        onPointerLeave={endDraw}
                      />
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ marginTop: "4px" }}
                        onClick={clearCanvas}
                      >
                        Clear signature
                      </button>
                    </div>
                  )}
                </div>

                {/* Optional Represent Me toggle */}
                <div className="sheet-subtle" style={{ padding: "12px" }}>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "8px",
                      fontSize: "12.5px",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={representMe}
                      onChange={(e) => setRepresentMe(e.target.checked)}
                      style={{ marginTop: "3px" }}
                    />
                    <span>
                      <strong>Optional: Turn on “Represent Me”</strong> — bring me vetted B2B
                      sponsors like this automatically (only pay a cut when you get paid).
                    </span>
                  </label>
                  {representMe && (
                    <div style={{ marginTop: "8px", display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ fontSize: "12px", color: "var(--ink-muted)" }}>
                        My floor rate ($):
                      </span>
                      <input
                        className="input font-mono"
                        style={{ width: "110px", padding: "5px 8px" }}
                        type="number"
                        value={floorRateDollars}
                        onChange={(e) => setFloorRateDollars(e.target.value)}
                      />
                    </div>
                  )}
                </div>

                {signError && <div className="callout callout-error">{signError}</div>}

                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: "100%" }}
                  disabled={signLoading || !otpSent}
                >
                  {signLoading ? "Executing Agreement..." : "Verify Identity & Sign Agreement"}
                </button>
              </form>
            )}
          </section>

          {/* Tracking Link & Attribution */}
          <section className="sheet" style={{ padding: "22px" }}>
            <span className="kicker">04 · Your Tracked Link &amp; Mention Code</span>
            <p style={{ fontSize: "13px", color: "var(--ink-secondary)", margin: "6px 0 12px" }}>
              Place this exact link in the top 2 lines of your video description / show notes so
              views, clicks, and booked demos attribute automatically.
            </p>

            <div style={{ display: "grid", gap: "10px" }}>
              <div
                className="sheet-subtle"
                style={{
                  padding: "10px 12px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <code className="font-mono" style={{ fontSize: "12px", wordBreak: "break-all" }}>
                  {trackingUrl}
                </code>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => copyText("link", trackingUrl)}
                >
                  <Copy size={13} /> {copied === "link" ? "Copied" : "Copy"}
                </button>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: "13px",
                }}
              >
                <span style={{ color: "var(--ink-muted)" }}>
                  Mention Code:{" "}
                  <strong className="font-mono" style={{ color: "var(--ink-primary)" }}>
                    {deal.mentionCode}
                  </strong>
                </span>
                <span className="font-mono" style={{ fontSize: "12px", color: "var(--accent-forest)" }}>
                  {deal.verifiedClicks} verified clicks · {deal.demosBooked} demos
                </span>
              </div>
            </div>
          </section>

          {/* Draft Submission (48h Factual Check) & Live YouTube Verification */}
          <section className="sheet" style={{ padding: "22px", display: "grid", gap: "18px" }}>
            <div>
              <span className="kicker">05 · 48h Technical Factual Review</span>
              <form onSubmit={submitDraft} style={{ marginTop: "10px", display: "grid", gap: "8px" }}>
                <input
                  className="input"
                  value={draftUrl}
                  onChange={(e) => setDraftUrl(e.target.value)}
                  placeholder="Unlisted YouTube / Loom / script URL"
                  required
                />
                <input
                  className="input"
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Timestamp or quick note (e.g., segment runs 03:15–06:00)"
                />
                <button type="submit" className="btn btn-secondary btn-sm" disabled={draftSaving}>
                  {draftSaving ? "Submitting..." : "Submit for Factual Check"}
                </button>
              </form>
              {deal.factualReviewStatus !== "not_submitted" && (
                <div style={{ marginTop: "8px", fontSize: "12.5px" }}>
                  Status:{" "}
                  <span
                    className={`badge ${
                      deal.factualReviewStatus === "approved" ? "badge-verified" : "badge-warn"
                    }`}
                  >
                    {deal.factualReviewStatus.replace("_", " ")}
                  </span>
                  {deal.factualReviewNotes && (
                    <div style={{ marginTop: "4px", color: "var(--ink-secondary)" }}>
                      {deal.factualReviewNotes}
                    </div>
                  )}
                </div>
              )}
            </div>

            <hr className="divider" />

            <div>
              <span className="kicker">06 · Publish &amp; Live YouTube Verification</span>
              <form
                onSubmit={verifyLiveVideo}
                style={{ marginTop: "10px", display: "grid", gap: "8px" }}
              >
                <input
                  className="input"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://youtube.com/watch?v=..."
                  required
                />
                <button type="submit" className="btn btn-primary btn-sm" disabled={verifyingVideo}>
                  {verifyingVideo ? (
                    <>
                      <Loader2 size={14} /> Querying YouTube API...
                    </>
                  ) : (
                    <>
                      <PlayCircle size={14} /> Verify Published Video &amp; Views
                    </>
                  )}
                </button>
              </form>

              {deal.latestSnapshot && (
                <div className="sheet-subtle" style={{ marginTop: "12px", padding: "12px", fontSize: "12.5px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong>Live YouTube Snapshot</strong>
                    {deal.liveVideoUrl && (
                      <a
                        href={deal.liveVideoUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: "inline-flex", alignItems: "center", gap: "4px", color: "var(--accent-forest)" }}
                      >
                        Watch <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                  <div className="font-mono" style={{ marginTop: "6px", display: "flex", gap: "12px", flexWrap: "wrap" }}>
                    <span>{deal.latestSnapshot.viewCount.toLocaleString()} views</span>
                    <span>{deal.latestSnapshot.likeCount} likes</span>
                    <span>{deal.latestSnapshot.commentCount} comments</span>
                    <span>
                      Link: {deal.latestSnapshot.linkPresent ? "Verified ✓" : "Missing"}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
