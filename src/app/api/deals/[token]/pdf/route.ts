import { NextRequest, NextResponse } from "next/server";
import { repo } from "@/db/repository";
import { generateContractPdf } from "@/lib/pdf";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const deal = await repo.getDealByToken(token);
    if (!deal) {
      return NextResponse.json({ error: "Deal not found" }, { status: 404 });
    }

    const pdfBytes = await generateContractPdf({
      dealId: deal.id,
      campaignBrandName: deal.campaign.brandName,
      voiceName: deal.voice.name,
      voiceChannelUrl: deal.voice.channelUrl,
      terms: deal.contractTerms,
      contractBody: deal.contractBody,
      signerAudit: deal.signerAudit,
    });

    const filename = `kollaborate-agreement-${deal.magicToken}.pdf`;
    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[DEAL_PDF_ERROR]", err);
    return NextResponse.json({ error: "Failed to generate contract PDF" }, { status: 500 });
  }
}
