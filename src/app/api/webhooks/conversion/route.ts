import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { repo } from "@/db/repository";

const schema = z.object({
  trackingCode: z.string().optional(),
  mentionCode: z.string().optional(),
  eventType: z.enum(["lead", "demo_booked", "trial", "revenue"]).default("demo_booked"),
  source: z.string().default("webhook"),
  valueCents: z.number().int().nonnegative().default(0),
  notes: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid conversion payload" }, { status: 400 });
    }

    const deal = parsed.data.trackingCode
      ? await repo.getDealByTrackingCode(parsed.data.trackingCode)
      : parsed.data.mentionCode
      ? await repo.getDealByMentionCode(parsed.data.mentionCode)
      : null;

    if (!deal) {
      return NextResponse.json(
        { error: "No deal matched the provided trackingCode or mentionCode." },
        { status: 404 }
      );
    }

    const conversion = await repo.recordConversion({
      dealId: deal.id,
      eventType: parsed.data.eventType,
      source: parsed.data.source,
      valueCents: parsed.data.valueCents,
      notes: parsed.data.notes,
    });

    await repo.addDealEvent({
      dealId: deal.id,
      actor: "system",
      eventType: "conversion_recorded",
      summary: `Attributed ${parsed.data.eventType.replace("_", " ")} via ${parsed.data.source}${
        parsed.data.notes ? `: ${parsed.data.notes}` : ""
      }.`,
    });

    return NextResponse.json({ ok: true, conversion }, { status: 201 });
  } catch (err) {
    console.error("[CONVERSION_WEBHOOK_ERROR]", err);
    return NextResponse.json({ error: "Failed to record conversion" }, { status: 500 });
  }
}
