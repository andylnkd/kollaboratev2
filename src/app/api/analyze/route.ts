import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeBrandUrl } from "@/services/analyzer";

const schema = z.object({
  url: z.string().min(3),
  goal: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid company website URL." },
        { status: 400 }
      );
    }

    const analysis = await analyzeBrandUrl(parsed.data.url, parsed.data.goal);
    return NextResponse.json(analysis);
  } catch (err) {
    console.error("[ANALYZE_ERROR]", err);
    return NextResponse.json({ error: "Analysis failed" }, { status: 500 });
  }
}
