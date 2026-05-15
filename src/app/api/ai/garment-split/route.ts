import { NextResponse } from "next/server";
import { z } from "zod";

import { analyzeGarmentSplitWithQwen } from "@/lib/ai-engine";
import { buildTopBottomSplitCrops } from "@/lib/client-image";

const splitSchema = z.object({
  imageUrl: z.string().min(1),
  hint: z.string().optional()
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = splitSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const aiResult = await analyzeGarmentSplitWithQwen(parsed.data);

  if (aiResult && aiResult.segments.length > 0) {
    return NextResponse.json({
      source: "qwen",
      ...aiResult
    });
  }

  const fallbackCrops = buildTopBottomSplitCrops();
  return NextResponse.json({
    source: "heuristic",
    segments: fallbackCrops.map((entry) => ({
      id: entry.id,
      category: entry.category,
      label: entry.label,
      crop: entry.crop,
      color: "",
      colorHex: "",
      name: "",
      pattern: "SOLID",
      season: "SPRING",
      material: null,
      warmth: 3
    })),
    note: "AI segmentation unavailable. Using default split regions. Please set DASHSCOPE_API_KEY for Qwen vision."
  });
}
