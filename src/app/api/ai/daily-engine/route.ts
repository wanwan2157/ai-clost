import { NextResponse } from "next/server";
import { z } from "zod";

import { buildDailyEngine } from "@/lib/ai-engine";
import { occasions } from "@/lib/domain";
import { resolveStyleSignal } from "@/lib/style-signal";
import { resolveDailyWeather } from "@/lib/weather";

const dailyEngineSchema = z.object({
  city: z.string().min(1),
  occasion: z.enum(occasions),
  useLiveWeather: z.boolean().default(true),
  temperatureC: z.number().min(-20).max(45).optional(),
  raining: z.boolean().optional()
}).superRefine((value, ctx) => {
  if (!value.useLiveWeather && typeof value.temperatureC !== "number") {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Manual temperature is required when live weather is disabled.",
      path: ["temperatureC"]
    });
  }

  if (!value.useLiveWeather && typeof value.raining !== "boolean") {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Manual rain flag is required when live weather is disabled.",
      path: ["raining"]
    });
  }
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = dailyEngineSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid daily engine payload",
        issues: parsed.error.flatten()
      },
      { status: 400 }
    );
  }

  const weather = await resolveDailyWeather({
    city: parsed.data.city,
    useLiveWeather: parsed.data.useLiveWeather,
    temperatureC: parsed.data.temperatureC,
    raining: parsed.data.raining
  });
  const styleSignal = await resolveStyleSignal();

  const result = await buildDailyEngine({
    occasion: parsed.data.occasion,
    weather,
    styleSignal
  });

  return NextResponse.json(result);
}
