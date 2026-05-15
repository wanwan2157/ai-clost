import { NextResponse } from "next/server";
import { z } from "zod";

import { buildTryOnFallback, buildTryOnWithOotd } from "@/lib/ootd-adapter";
import { getWardrobeData } from "@/lib/queries";

export const runtime = "nodejs";

const virtualTryOnSchema = z.object({
  pose: z.enum(["front", "casual", "power"]).optional(),
  title: z.string().min(1),
  garmentIds: z.array(z.string()).min(1),
  preferRealModel: z.boolean().optional(),
  modelImageUrl: z.string().optional(),
  garmentImageUrl: z.string().optional()
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = virtualTryOnSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid virtual try-on payload",
        issues: parsed.error.flatten()
      },
      { status: 400 }
    );
  }

  const wardrobe = await getWardrobeData();
  const garments = wardrobe.filter((garment) => parsed.data.garmentIds.includes(garment.id));

  if (garments.length === 0) {
    return NextResponse.json({ error: "No garments selected" }, { status: 400 });
  }

  const warnings: string[] = [];
  const wantsRealModel = parsed.data.preferRealModel && parsed.data.modelImageUrl;

  if (wantsRealModel) {
    try {
      const result = await buildTryOnWithOotd({
        pose: parsed.data.pose,
        title: parsed.data.title,
        garments,
        modelImageUrl: parsed.data.modelImageUrl,
        garmentImageUrl: parsed.data.garmentImageUrl
      });

      if (result) {
        return NextResponse.json(result);
      }

      warnings.push(
        "Real OOTDiffusion was not used. Check that the model photo and garment input are raster images and the local repo is available."
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown OOTDiffusion execution error";
      warnings.push(`OOTDiffusion failed and the request fell back to preview mode: ${message}`);
    }
  } else if (parsed.data.preferRealModel) {
    warnings.push("Preview mode used because no model photo was uploaded.");
  }

  const fallback = buildTryOnFallback(
    {
      pose: parsed.data.pose,
      title: parsed.data.title,
      garments,
      modelImageUrl: parsed.data.modelImageUrl,
      garmentImageUrl: parsed.data.garmentImageUrl
    },
    warnings
  );

  return NextResponse.json(fallback);
}
