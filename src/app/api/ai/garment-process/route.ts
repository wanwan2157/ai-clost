import { NextResponse } from "next/server";
import { z } from "zod";

import { processGarmentPhoto } from "@/lib/ai-engine";

const garmentProcessSchema = z.object({
  imageUrl: z.string().min(1),
  name: z.string().optional(),
  hint: z.string().optional()
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = garmentProcessSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid garment process payload",
        issues: parsed.error.flatten()
      },
      { status: 400 }
    );
  }

  const result = await processGarmentPhoto(parsed.data);
  return NextResponse.json(result);
}
