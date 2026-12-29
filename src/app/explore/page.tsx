import Navbar from "@/components/Navbar";
import CompanyExplorerClient from "@/components/CompanyExplorerClient";
import OperatorSubNav from "@/components/OperatorSubNav";
import { isDatabaseConfigured } from "@/db";
import { agentRepo } from "@/db/agent-repo";
import { requireOperatorPage } from "@/lib/auth";
import { getLlmUsageStats } from "@/lib/llm";
import { getExplorerSummary, searchExplorerCompanies } from "@/services/explorer";

export const dynamic = "force-dynamic";

export default async function ExplorePage() {
  // Strictly an Operator prospecting & database management tool — never exposed to public buyers.
  await requireOperatorPage("/explore");

  if (!isDatabaseConfigured()) {
    return (
      <div>
        <Navbar />
        <main className="container" style={{ paddingTop: "28px", paddingBottom: "80px" }}>
          <OperatorSubNav active="explore" llmUsage={getLlmUsageStats()} />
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

  const [initialSummary, initialData, pendingApprovals, agentStorageStatus] = await Promise.all([
    getExplorerSummary({ b2bOnly: false }),
    searchExplorerCompanies({ b2bOnly: false, page: 1, limit: 24 }),
    agentRepo.listApprovals({ status: "pending", limit: 100 }),
    agentRepo.getStorageStatus(),
  ]);

  return (
    <div>
      <Navbar />
      <main className="container" style={{ paddingTop: "28px", paddingBottom: "80px" }}>
        <OperatorSubNav
          active="explore"
          pendingCount={pendingApprovals.length}
          llmUsage={getLlmUsageStats()}
          agentStorageStatus={agentStorageStatus}
        />
        <CompanyExplorerClient
          initialSummary={initialSummary}
          initialData={initialData}
          isAuthenticated={true}
          isOperator={true}
          isPaid={true}
        />
      </main>
    </div>
  );
}
