import { NextResponse } from "next/server";

import { occasions, type Occasion } from "@/lib/domain";
import { getRecommendations } from "@/lib/queries";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const raw = searchParams.get("occasion")?.toUpperCase();
  const occasion = (occasions.includes(raw as Occasion) ? raw : "COMMUTE") as Occasion;
  const recommendations = await getRecommendations(occasion);

  return NextResponse.json(recommendations);
}
