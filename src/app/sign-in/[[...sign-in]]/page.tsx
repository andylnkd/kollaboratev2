import Link from "next/link";
import { SignIn } from "@clerk/nextjs";
import { ShieldCheck } from "lucide-react";
import Navbar from "@/components/Navbar";
import { isClerkConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SignInPage(context: {
  searchParams: Promise<{ reason?: string; redirect_url?: string }>;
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
        <div style={{ textAlign: "center", maxWidth: "500px" }}>
          <span className="kicker">Client Workspace</span>
          <h1 style={{ fontSize: "34px", marginTop: "8px", lineHeight: 1.15 }}>
            Sign in to Kollaborate
          </h1>
          <p style={{ color: "var(--ink-secondary)", fontSize: "14.5px", marginTop: "8px" }}>
            Review verified industry voice shortlists, approve placements, and track live video
            views and attributed demos.
          </p>
        </div>

        {clerkReady ? (
          <SignIn
            path="/sign-in"
            routing="path"
            signUpUrl="/sign-up"
            fallbackRedirectUrl={sp.redirect_url || "/app"}
          />
        ) : (
          <div
            className="sheet"
            style={{ padding: "28px 30px", maxWidth: "520px", width: "100%", textAlign: "center" }}
          >
            <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
              <ShieldCheck size={18} color="#14532D" />
              <span className="kicker">Access Temporarily Unavailable</span>
            </div>
            <h2 style={{ fontSize: "22px" }}>Client sign-in is being configured</h2>
            <p style={{ color: "var(--ink-secondary)", fontSize: "14px", marginTop: "8px" }}>
              Client sign-in will be live shortly. In the meantime, you can preview your strategy
              or request a verified YouTube shortlist directly.
            </p>
            <div
              style={{
                display: "flex",
                gap: "10px",
                flexWrap: "wrap",
                justifyContent: "center",
                marginTop: "18px",
              }}
            >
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
