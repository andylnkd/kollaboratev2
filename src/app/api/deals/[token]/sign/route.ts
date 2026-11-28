import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { repo } from "@/db/repository";
import { sha256 } from "@/lib/utils";

const signSchema = z.object({
  legalName: z.string().min(2),
  entityName: z.string().optional(),
  email: z.string().email(),
  billingAddress: z.string().min(5),
  otpCode: z.string().length(6),
  signatureText: z.string().min(2),
  signatureMode: z.enum(["typed", "drawn"]).default("typed"),
  signatureDataUrl: z.string().optional(),
  representMeEnabled: z.boolean().optional(),
  floorRateCents: z.number().int().nonnegative().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const deal = await repo.getDealByToken(token);
    if (!deal) {
      return NextResponse.json({ error: "Deal room not found" }, { status: 404 });
    }

    if (deal.signerAudit) {
      return NextResponse.json({ error: "Agreement is already signed." }, { status: 409 });
    }

    const body = await req.json();
    const parsed = signSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please complete all legal identity fields and your 6-digit email code." },
        { status: 400 }
      );
    }

    const emailLower = parsed.data.email.trim().toLowerCase();
    const expectedHash = sha256(`${deal.id}:${emailLower}:${parsed.data.otpCode.trim()}`);

    if (!deal.otpCodeHash || deal.otpCodeHash !== expectedHash) {
      return NextResponse.json(
        { error: "Verification code does not match. Please request a fresh 6-digit code." },
        { status: 400 }
      );
    }

    if (deal.otpExpiresAt && new Date(deal.otpExpiresAt).getTime() < Date.now()) {
      return NextResponse.json(
        { error: "Verification code expired. Please request a new code." },
        { status: 400 }
      );
    }

    const now = new Date();
    const forwarded = req.headers.get("x-forwarded-for") || "127.0.0.1";
    const ipAddress = forwarded.split(",")[0].trim();
    const userAgent = req.headers.get("user-agent") || "Unknown";

    const signerAudit = {
      legalName: parsed.data.legalName.trim(),
      entityName: parsed.data.entityName?.trim() || undefined,
      email: emailLower,
      billingAddress: parsed.data.billingAddress.trim(),
      signatureText: parsed.data.signatureText.trim(),
      signatureMode: parsed.data.signatureMode,
      signatureDataUrl: parsed.data.signatureDataUrl,
      otpVerifiedAt: now.toISOString(),
      signedAt: now.toISOString(),
      ipAddress,
      userAgent,
      documentSha256: sha256(deal.contractBody),
    };

    await repo.updateDeal(deal.id, {
      stage: "signed",
      otpVerifiedAt: now,
      otpCodeHash: null,
      signerAudit,
      lastTouchAt: now,
      nextFollowUpAt: new Date(now.getTime() + 4 * 86_400_000),
      followUpNote: `Contract executed! Confirm sandbox/talking points and rough-cut date before ${deal.contractTerms.publishDeadline}.`,
    });

    await repo.updateVoice(deal.voiceId, {
      legalName: signerAudit.legalName,
      entityName: signerAudit.entityName || null,
      contactEmail: emailLower,
      verificationStatus: "accredited",
      ownershipProof: `OTP-verified legal identity (${emailLower}) & signed B2B agreement`,
      representMeEnabled:
        parsed.data.representMeEnabled ?? deal.voice.representMeEnabled,
      floorRateCents: parsed.data.floorRateCents ?? deal.voice.floorRateCents,
    });

    await repo.addDealEvent({
      dealId: deal.id,
      actor: "voice",
      eventType: "contract_signed",
      summary: `${signerAudit.legalName} verified email OTP and electronically signed the B2B agreement (SHA-256: ${signerAudit.documentSha256.slice(0, 12)}...).`,
    });

    const updated = await repo.getDealByToken(token);
    return NextResponse.json({ ok: true, deal: updated });
  } catch (err) {
    console.error("[DEAL_SIGN_ERROR]", err);
    return NextResponse.json({ error: "Failed to execute signature" }, { status: 500 });
  }
}
