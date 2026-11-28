import { notFound } from "next/navigation";
import Link from "next/link";
import { repo } from "@/db/repository";
import { getAppUrl } from "@/lib/utils";
import DealRoomClient from "@/components/DealRoomClient";

export const dynamic = "force-dynamic";

export default async function DealRoomPage(context: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await context.params;
  const deal = await repo.getDealByToken(token);

  if (!deal) {
    notFound();
  }

  return (
    <div>
      <header className="site-header">
        <div className="container site-header-inner">
          <Link href="/" className="brand-mark">
            <span>Kollaborate</span>
            <span className="brand-mark-tag">Deal Room</span>
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: "14px", fontSize: "13px" }}>
            <span style={{ color: "var(--ink-muted)" }}>
              Private link for <strong>{deal.voice.name}</strong>
            </span>
            <Link href="/ops" className="btn btn-ghost btn-sm">
              Operator View
            </Link>
          </div>
        </div>
      </header>

      <main className="container" style={{ paddingTop: "32px", paddingBottom: "72px" }}>
        <DealRoomClient initialDeal={deal} appUrl={getAppUrl()} />
      </main>
    </div>
  );
}
