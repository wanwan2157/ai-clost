import { NextResponse } from "next/server";
import { z } from "zod";

import { getInteractionState, recordInteraction } from "@/lib/queries";

const interactionSchema = z.object({
  type: z.enum(["LIKE", "SAVE", "SHARE", "DISLIKE", "WORE"]),
  outfitId: z.string().optional(),
  garmentId: z.string().optional(),
  garmentIds: z.array(z.string()).optional(),
  toggle: z.boolean().optional()
});

export async function GET() {
  const state = await getInteractionState();
  return NextResponse.json(state);
}

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = interactionSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid interaction payload",
        issues: parsed.error.flatten()
      },
      { status: 400 }
    );
  }

  const result = await recordInteraction(parsed.data);
  return NextResponse.json(result);
}
