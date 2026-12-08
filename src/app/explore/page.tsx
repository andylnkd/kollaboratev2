import Navbar from "@/components/Navbar";
import CompanyExplorerClient from "@/components/CompanyExplorerClient";
import { isDatabaseConfigured } from "@/db";
import { getCurrentViewer } from "@/lib/auth";
import { getExplorerSummary, searchExplorerCompanies } from "@/services/explorer";

export const dynamic = "force-dynamic";

export default async function ExplorePage() {
  if (!isDatabaseConfigured()) {
    return (
      <div>
        <Navbar />
        <main className="container" style={{ paddingTop: "48px", paddingBottom: "80px" }}>
          <div className="sheet" style={{ padding: "32px" }}>
            <span className="kicker">Database Required</span>
            <h1 style={{ fontSize: "30px", marginTop: "8px" }}>Connect Hetzner PostgreSQL</h1>
            <p style={{ color: "var(--ink-secondary)", marginTop: "8px" }}>
              Set <code className="font-mono">DATABASE_URL</code> in your environment to explore the
              live <code className="font-mono">company_master</code> catalog (48,763 companies).
            </p>
          </div>
        </main>
      </div>
    );
  }

  const viewer = await getCurrentViewer();
  const initialLimit = viewer.isAuthenticated ? 24 : 4;

  // Default to full 48,763-company catalog (b2bOnly=false) with B2B Focus as a 1-click toggle
  const [initialSummary, initialData] = await Promise.all([
    getExplorerSummary({ b2bOnly: false }),
    searchExplorerCompanies({ b2bOnly: false, page: 1, limit: initialLimit }),
  ]);

  return (
    <div>
      <Navbar />
      <main className="container" style={{ paddingTop: "36px", paddingBottom: "80px" }}>
        <CompanyExplorerClient
          initialSummary={initialSummary}
          initialData={initialData}
          isAuthenticated={viewer.isAuthenticated}
          isOperator={viewer.isOperator}
          isPaid={viewer.isPaid}
        />
      </main>
    </div>
  );
}
