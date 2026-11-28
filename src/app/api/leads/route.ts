import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { repo } from "@/db/repository";
import { makeId, normalizeUrl } from "@/lib/utils";

const schema = z.object({
  type: z.enum(["brand", "voice_represent_me"]),
  name: z.string().min(2),
  email: z.string().email(),
  url: z.string().min(3),
  companyOrChannel: z.string().optional(),
  budgetOrRate: z.string().optional(),
  notes: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please provide valid name, email, and URL." },
        { status: 400 }
      );
    }

    const lead = await repo.createLead({
      id: makeId("lead"),
      type: parsed.data.type,
      name: parsed.data.name.trim(),
      email: parsed.data.email.trim().toLowerCase(),
      url: normalizeUrl(parsed.data.url),
      companyOrChannel: parsed.data.companyOrChannel?.trim() || null,
      budgetOrRate: parsed.data.budgetOrRate?.trim() || null,
      notes: parsed.data.notes?.trim() || null,
    });

    return NextResponse.json({ ok: true, lead }, { status: 201 });
  } catch (err) {
    console.error("[LEADS_POST_ERROR]", err);
    return NextResponse.json({ error: "Could not save request" }, { status: 500 });
  }
}
