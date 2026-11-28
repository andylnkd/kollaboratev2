/**
 * Lightweight transactional email helper via Resend REST API.
 * Falls back cleanly in local development so OTP verification can be tested
 * without configuring a live sending domain first.
 */

interface SendOtpEmailInput {
  to: string;
  otp: string;
  brandName: string;
  dealUrl: string;
}

export async function sendSigningOtpEmail(input: SendOtpEmailInput): Promise<{
  delivered: boolean;
  mode: "resend" | "dev_fallback";
}> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || "Kollaborate Deals <deals@kollaborate.co>";

  if (!apiKey) {
    console.log(
      `[KOLLABORATE DEV OTP] To: ${input.to} | Code: ${input.otp} | Deal: ${input.dealUrl}`
    );
    return { delivered: true, mode: "dev_fallback" };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [input.to],
      subject: `${input.otp} is your Kollaborate contract verification code`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; color: #141413; max-width: 520px; line-height: 1.6;">
          <p style="font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #14532D; font-weight: 600;">KOLLABORATE DEAL ROOM</p>
          <h2 style="margin: 8px 0 12px; font-weight: 600;">Verify your email to sign your ${input.brandName} agreement</h2>
          <p>Enter this 6-digit verification code in the Deal Room to confirm your legal identity before signing:</p>
          <div style="font-size: 28px; letter-spacing: 0.22em; font-weight: 700; padding: 14px 18px; background: #FAF9F6; border: 1px solid #E5E2DC; border-radius: 6px; display: inline-block; margin: 12px 0;">
            ${input.otp}
          </div>
          <p style="font-size: 13px; color: #57554F;">This code expires in 15 minutes. Deal Room: <a href="${input.dealUrl}">${input.dealUrl}</a></p>
        </div>
      `,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("[RESEND_OTP_ERROR]", errText);
    return { delivered: false, mode: "resend" };
  }

  return { delivered: true, mode: "resend" };
}
