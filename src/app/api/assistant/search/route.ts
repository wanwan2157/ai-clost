import { NextResponse } from "next/server";
import { z } from "zod";

import { assistantSearch } from "@/lib/queries";

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = z
    .object({
      query: z.string().min(1),
      frameImageUrl: z.string().min(1).optional()
    })
    .safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Query is required" }, { status: 400 });
  }

  const result = await assistantSearch(
    parsed.data.query,
    parsed.data.frameImageUrl
  );
  return NextResponse.json(result);
}
