import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import CampaignDetailClient from "@/components/CampaignDetailClient";
import OperatorSubNav from "@/components/OperatorSubNav";
import { agentRepo } from "@/db/agent-repo";
import { repo } from "@/db/repository";
import { requireOperatorPage } from "@/lib/auth";
import { getLlmUsageStats } from "@/lib/llm";
import { getAppUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function CampaignOpsDetailPage(context: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await context.params;
  await requireOperatorPage(`/ops/campaigns/${id}`);
  const campaign = await repo.getCampaignById(id);

  if (!campaign) {
    notFound();
  }

  const [deals, voices, pendingApprovals, agentStorageStatus] = await Promise.all([
    repo.listDeals(campaign.id),
    repo.listVoices(),
    agentRepo.listApprovals({ status: "pending", limit: 100 }),
    agentRepo.getStorageStatus(),
  ]);

  return (
    <div>
      <Navbar />
      <main className="container" style={{ paddingTop: "28px", paddingBottom: "80px" }}>
        <OperatorSubNav
          active="inbox"
          pendingCount={pendingApprovals.length}
          llmUsage={getLlmUsageStats()}
          agentStorageStatus={agentStorageStatus}
        />
        <CampaignDetailClient
          campaign={campaign}
          initialDeals={deals}
          voices={voices}
          appUrl={getAppUrl()}
        />
      </main>
    </div>
  );
}
