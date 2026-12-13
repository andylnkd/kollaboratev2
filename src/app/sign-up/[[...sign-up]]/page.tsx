import Link from "next/link";
import { SignUp } from "@clerk/nextjs";
import { ShieldCheck } from "lucide-react";
import Navbar from "@/components/Navbar";
import { isClerkConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SignUpPage(context: {
  searchParams: Promise<{ redirect_url?: string }>;
}) {
  const sp = await context.searchParams;
  const clerkReady = isClerkConfigured();

  return (
    <div>
      <Navbar />
      <main
        className="container-narrow"
        style={{
          paddingTop: "56px",
          paddingBottom: "88px",
          display: "grid",
          gap: "24px",
          justifyItems: "center",
        }}
      >
        <div style={{ textAlign: "center", maxWidth: "520px" }}>
          <span className="kicker">Create Client Account</span>
          <h1 style={{ fontSize: "34px", marginTop: "8px", lineHeight: 1.15 }}>
            Launch verified B2B sponsorships
          </h1>
          <p style={{ color: "var(--ink-secondary)", fontSize: "14.5px", marginTop: "8px" }}>
            Create your brand workspace to review audited YouTube voice shortlists, approve
            placements, and track live campaign attribution.
          </p>
        </div>

        {clerkReady ? (
          <SignUp
            path="/sign-up"
            routing="path"
            signInUrl="/sign-in"
            fallbackRedirectUrl={sp.redirect_url || "/app"}
          />
        ) : (
          <div
            className="sheet"
            style={{ padding: "28px 30px", maxWidth: "520px", width: "100%", textAlign: "center" }}
          >
            <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
              <ShieldCheck size={18} color="#14532D" />
              <span className="kicker">Early Access · Brand Accounts</span>
            </div>
            <h2 style={{ fontSize: "22px" }}>Self-serve accounts are opening shortly</h2>
            <p style={{ color: "var(--ink-secondary)", fontSize: "14px", margin: "8px 0 18px" }}>
              Request a verified YouTube shortlist below and we will activate your workspace
              directly.
            </p>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", justifyContent: "center" }}>
              <Link href="/#start" className="btn btn-primary btn-sm">
                Request Verified Shortlist
              </Link>
              <Link href="/#strategy-preview" className="btn btn-secondary btn-sm">
                Preview Strategy
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
