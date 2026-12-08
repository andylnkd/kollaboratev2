import Navbar from "@/components/Navbar";
import OpsWorkspace from "@/components/OpsWorkspace";
import { getStorageMode, repo } from "@/db/repository";
import { requireOperatorPage } from "@/lib/auth";
import { computeCampaignRoi, computeFollowUpQueue } from "@/services/operations";

export const dynamic = "force-dynamic";

export default async function OpsPage() {
  await requireOperatorPage("/ops");

  const [campaigns, voices, deals, leads] = await Promise.all([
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

  return (
    <div>
      <Navbar />
      <main className="container" style={{ paddingTop: "36px", paddingBottom: "80px" }}>
        <OpsWorkspace
          initialCampaigns={enrichedCampaigns}
          initialVoices={voices}
          initialFollowUps={followUps}
          initialLeads={leads}
          storageMode={getStorageMode()}
        />
      </main>
    </div>
  );
}
