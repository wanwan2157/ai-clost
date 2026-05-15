import { NextResponse } from "next/server";
import { z } from "zod";

import { getUserProfile, updateUserProfile } from "@/lib/queries";

const updateProfileSchema = z.object({
  name: z.string().trim().min(1).max(40),
  city: z.string().trim().max(40).optional().or(z.literal("")),
  styleKeywords: z.array(z.string().trim().min(1).max(20)).min(1).max(8)
});

export async function GET() {
  const profile = await getUserProfile();
  return NextResponse.json(profile);
}

export async function PUT(request: Request) {
  const body = await request.json();
  const parsed = updateProfileSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid profile payload",
        issues: parsed.error.flatten()
      },
      { status: 400 }
    );
  }

  const profile = await updateUserProfile({
    name: parsed.data.name,
    city: parsed.data.city,
    styleKeywords: parsed.data.styleKeywords
  });

  return NextResponse.json(profile);
}
