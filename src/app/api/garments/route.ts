import { NextResponse } from "next/server";
import { z } from "zod";

import { colorOptions } from "@/lib/content";
import { garmentCategories, garmentPatterns, seasons } from "@/lib/domain";
import { createGarments, getWardrobeData } from "@/lib/queries";

const garmentInputSchema = z.object({
  name: z.string().min(1),
  brand: z.string().optional(),
  notes: z.string().optional(),
  material: z.string().nullable().optional(),
  category: z.enum(garmentCategories),
  pattern: z.enum(garmentPatterns),
  season: z.enum(seasons),
  color: z.string().min(1),
  colorHex: z.string().regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/),
  warmth: z.number().min(1).max(5),
  imageUrl: z.string().optional(),
  tags: z.array(z.string()).optional()
});

export async function GET() {
  const garments = await getWardrobeData();
  return NextResponse.json(garments);
}

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = z
    .object({
      garments: z.array(garmentInputSchema).min(1)
    })
    .safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid payload",
        issues: parsed.error.flatten()
      },
      { status: 400 }
    );
  }

  const sanitized = parsed.data.garments.map((garment) => ({
    ...garment,
    colorHex:
      colorOptions.find((item) => item.value === garment.color)?.hex ?? garment.colorHex
  }));

  const created = await createGarments(sanitized);
  return NextResponse.json(created, { status: 201 });
}
