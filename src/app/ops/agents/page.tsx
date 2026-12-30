import Navbar from "@/components/Navbar";
import AgentsConsoleClient from "@/components/AgentsConsoleClient";
import { agentRepo } from "@/db/agent-repo";
import { requireOperatorPage } from "@/lib/auth";
import { getLlmUsageStats } from "@/lib/llm";
import { getAppUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function OpsAgentsPage() {
  await requireOperatorPage("/ops/agents");

  const [runs, health, scorecard, storageStatus, pendingApprovals] = await Promise.all([
    agentRepo.listRuns(40),
    agentRepo.getAgentHealthMetrics(),
    agentRepo.getExperimentScorecard(),
    agentRepo.getStorageStatus(),
    agentRepo.listApprovals({ status: "pending", limit: 100 }),
  ]);

  return (
    <div>
      <Navbar />
      <main className="container" style={{ paddingTop: "28px", paddingBottom: "80px" }}>
        <AgentsConsoleClient
          initialRuns={runs}
          initialHealth={health}
          initialScorecard={scorecard}
          initialLlmUsage={getLlmUsageStats()}
          storageStatus={storageStatus}
          pendingCount={pendingApprovals.length}
          appUrl={getAppUrl()}
        />
      </main>
    </div>
  );
}
