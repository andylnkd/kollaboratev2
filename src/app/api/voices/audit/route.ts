import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runVoiceVerificationAudit } from "@/services/verification";
import { repo } from "@/db/repository";
import { requireOperatorApi } from "@/lib/auth";

const schema = z.object({
  channelUrl: z.string().min(3),
  targetBuyer: z.string().min(3),
  contactEmail: z.string().email().optional().or(z.literal("")),
  linkedinUrl: z.string().optional(),
  platform: z.enum(["youtube", "newsletter", "podcast", "linkedin"]).default("youtube"),
});

export async function GET(req: NextRequest) {
  const authCheck = await requireOperatorApi(req);
  if (!authCheck.ok) return authCheck.response;

  const voices = await repo.listVoices();
  return NextResponse.json({ voices });
}

export async function POST(req: NextRequest) {
  const authCheck = await requireOperatorApi(req);
  if (!authCheck.ok) return authCheck.response;

  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Provide a valid channel URL and target buyer description." },
        { status: 400 }
      );
    }

    const result = await runVoiceVerificationAudit({
      channelUrl: parsed.data.channelUrl,
      targetBuyer: parsed.data.targetBuyer,
      contactEmail: parsed.data.contactEmail || undefined,
      linkedinUrl: parsed.data.linkedinUrl || undefined,
      platform: parsed.data.platform,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("[VOICE_AUDIT_ERROR]", err);
    return NextResponse.json({ error: "Voice audit failed" }, { status: 500 });
  }
}
