import { NextResponse } from "next/server";
import { z } from "zod";

import { parseBodyPhoto } from "@/lib/ai-engine";

const bodyParseSchema = z.object({
  pose: z.enum(["front", "casual", "power"]).optional(),
  topColorHex: z.string().optional(),
  bottomColorHex: z.string().optional()
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = bodyParseSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid body parse payload",
        issues: parsed.error.flatten()
      },
      { status: 400 }
    );
  }

  return NextResponse.json(parseBodyPhoto(parsed.data));
}
