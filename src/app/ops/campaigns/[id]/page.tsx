import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import CampaignDetailClient from "@/components/CampaignDetailClient";
import { repo } from "@/db/repository";
import { requireOperatorPage } from "@/lib/auth";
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

  const [deals, voices] = await Promise.all([
    repo.listDeals(campaign.id),
    repo.listVoices(),
  ]);

  return (
    <div>
      <Navbar />
      <main className="container" style={{ paddingTop: "32px", paddingBottom: "80px" }}>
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
