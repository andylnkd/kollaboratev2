import Navbar from "@/components/Navbar";
import OpsWorkspace from "@/components/OpsWorkspace";
import { agentRepo } from "@/db/agent-repo";
import { getStorageMode, repo } from "@/db/repository";
import { requireOperatorPage } from "@/lib/auth";
import { getLlmUsageStats } from "@/lib/llm";
import { computeCampaignRoi, computeFollowUpQueue } from "@/services/operations";

export const dynamic = "force-dynamic";

export default async function OpsPage() {
  await requireOperatorPage("/ops");

  const [approvals, agentStorageStatus, campaigns, voices, deals, leads] = await Promise.all([
    agentRepo.listApprovals({ status: "all", limit: 120 }),
    agentRepo.getStorageStatus(),
    repo.listCampaigns(),
    repo.listVoices(),
    repo.listDeals(),
    repo.listLeads(),
  ]);

  const enrichedCampaigns = campaigns.map((c) => {
    const cDeals = deals.filter((d) => d.campaignId === c.id);
    return {
      ...c,
      dealsCount: cDeals.length,
      roi: computeCampaignRoi(cDeals),
    };
  });

  const followUps = computeFollowUpQueue(deals);
  const llmUsage = getLlmUsageStats();

  return (
    <div>
      <Navbar />
      <main className="container" style={{ paddingTop: "28px", paddingBottom: "80px" }}>
        <OpsWorkspace
          initialApprovals={approvals}
          initialCampaigns={enrichedCampaigns}
          initialVoices={voices}
          initialFollowUps={followUps}
          initialLeads={leads}
          initialLlmUsage={llmUsage}
          storageMode={getStorageMode()}
          agentStorageStatus={agentStorageStatus}
        />
      </main>
    </div>
  );
}
