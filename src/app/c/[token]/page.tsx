import { notFound } from "next/navigation";
import Link from "next/link";
import { repo } from "@/db/repository";
import { computeCampaignRoi } from "@/services/operations";
import ClientPortalClient from "@/components/ClientPortalClient";

export const dynamic = "force-dynamic";

export default async function ClientPortalPage(context: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await context.params;
  const campaign = await repo.getCampaignByClientToken(token);

  if (!campaign) {
    notFound();
  }

  const deals = await repo.listDeals(campaign.id);
  const roi = computeCampaignRoi(deals);

  return (
    <div>
      <header className="site-header">
        <div className="container site-header-inner">
          <Link href="/" className="brand-mark">
            <span>Kollaborate</span>
            <span className="brand-mark-tag">Client Portal</span>
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <span style={{ fontSize: "13px", color: "var(--ink-muted)" }}>
              Live campaign view for <strong>{campaign.brandName}</strong>
            </span>
            <Link href={`/ops/campaigns/${campaign.id}`} className="btn btn-ghost btn-sm">
              Operator Desk
            </Link>
          </div>
        </div>
      </header>

      <main className="container" style={{ paddingTop: "32px", paddingBottom: "72px" }}>
        <ClientPortalClient campaign={campaign} initialDeals={deals} roi={roi} />
      </main>
    </div>
  );
}
