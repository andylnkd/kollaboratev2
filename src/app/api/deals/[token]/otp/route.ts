import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { repo } from "@/db/repository";
import { sendSigningOtpEmail } from "@/lib/email";
import { generateOtp, getAppUrl, sha256 } from "@/lib/utils";

const schema = z.object({
  email: z.string().email(),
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

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid email address required." }, { status: 400 });
    }

    const otp = generateOtp();
    const expiresAt = new Date(Date.now() + 15 * 60_000);

    await repo.updateDeal(deal.id, {
      otpCodeHash: sha256(`${deal.id}:${parsed.data.email.toLowerCase()}:${otp}`),
      otpExpiresAt: expiresAt,
    });

    const dealUrl = `${getAppUrl(req.nextUrl.origin)}/d/${deal.magicToken}`;
    const result = await sendSigningOtpEmail({
      to: parsed.data.email.trim().toLowerCase(),
      otp,
      brandName: deal.campaign.brandName,
      dealUrl,
    });

    return NextResponse.json({
      ok: true,
      mode: result.mode,
      expiresAt: expiresAt.toISOString(),
      // Only return preview code when RESEND_API_KEY is not configured so local testing works seamlessly
      devPreviewCode: result.mode === "dev_fallback" ? otp : undefined,
    });
  } catch (err) {
    console.error("[DEAL_OTP_ERROR]", err);
    return NextResponse.json({ error: "Failed to send verification code" }, { status: 500 });
  }
}
