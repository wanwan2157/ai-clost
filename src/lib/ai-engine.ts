import { colorOptions } from "@/lib/content";
import type {
  GarmentCategory,
  GarmentPattern,
  Occasion,
  Season
} from "@/lib/domain";
import { createBodyParseArtwork, createTryOnArtwork } from "@/lib/mock-art";
import { getRecommendations, getWardrobeData } from "@/lib/queries";
import { resolveStyleSignal } from "@/lib/style-signal";
import { enhanceRecommendationsWithAI } from "@/lib/ai-stylist";
import type {
  BodyParsingResult,
  DailyRecommendationResult,
  GarmentCardData,
  GarmentProcessingResult,
  StyleSignal,
  VirtualTryOnResult
} from "@/lib/types";
import type { ResolvedDailyWeather } from "@/lib/weather";
import { daysSince } from "@/lib/utils";

const categoryLabel: Record<GarmentCategory, string> = {
  TOP: "top",
  BOTTOM: "bottom",
  OUTERWEAR: "outerwear",
  DRESS: "dress",
  SHOES: "shoes",
  ACCESSORY: "accessory"
};

function inferColor(input: string) {
  const normalized = input.toLowerCase();
  return (
    colorOptions.find((color) => normalized.includes(color.value.toLowerCase())) ??
    colorOptions[0]
  );
}

function inferCategory(input: string): GarmentCategory {
  const normalized = input.toLowerCase();

  if (/dress|slip/i.test(normalized)) {
    return "DRESS";
  }
  if (/shirt|tee|t-shirt|top|blouse|sweater|knit|hoodie|cardigan/i.test(normalized)) {
    return "TOP";
  }
  if (/pants|trouser|jean|jeans|skirt|shorts/i.test(normalized)) {
    return "BOTTOM";
  }
  if (/coat|blazer|jacket|outerwear|trench/i.test(normalized)) {
    return "OUTERWEAR";
  }
  if (/shoe|loafer|sneaker|boot|heel|flat/i.test(normalized)) {
    return "SHOES";
  }
  if (/earring|bag|belt|hat|necklace|accessory/i.test(normalized)) {
    return "ACCESSORY";
  }

  return "TOP";
}

function inferPattern(input: string): GarmentPattern {
  const normalized = input.toLowerCase();

  if (/stripe|striped/i.test(normalized)) {
    return "STRIPED";
  }
  if (/check|checked|plaid/i.test(normalized)) {
    return "CHECKED";
  }
  if (/print|printed|graphic|floral/i.test(normalized)) {
    return "PRINTED";
  }
  if (/textured|knit|rib|pleated/i.test(normalized)) {
    return "TEXTURED";
  }

  return "SOLID";
}

function inferSeason(input: string): Season {
  const normalized = input.toLowerCase();

  if (/summer|linen|tank/i.test(normalized)) {
    return "SUMMER";
  }
  if (/winter|puffer|coat|wool/i.test(normalized)) {
    return "WINTER";
  }
  if (/autumn|fall|denim|trench/i.test(normalized)) {
    return "AUTUMN";
  }

  return "SPRING";
}

function inferMaterial(input: string) {
  const normalized = input.toLowerCase();

  if (/denim|jean/i.test(normalized)) {
    return "Denim";
  }
  if (/wool|cashmere/i.test(normalized)) {
    return "Wool";
  }
  if (/linen/i.test(normalized)) {
    return "Linen";
  }
  if (/silk|satin/i.test(normalized)) {
    return "Silk";
  }
  if (/leather/i.test(normalized)) {
    return "Leather";
  }
  if (/knit|rib/i.test(normalized)) {
    return "Knit";
  }
  if (/cotton/i.test(normalized)) {
    return "Cotton";
  }
  if (/poly/i.test(normalized)) {
    return "Polyester";
  }

  return null;
}

function inferWarmth(input: {
  category: GarmentCategory;
  season: Season;
  material: string | null;
}) {
  let warmth = input.season === "WINTER" ? 4 : input.season === "SUMMER" ? 2 : 3;

  if (input.category === "OUTERWEAR") {
    warmth += 1;
  }
  if (input.category === "SHOES" || input.category === "ACCESSORY") {
    warmth = Math.max(1, warmth - 1);
  }
  if (input.material && /wool|cashmere|leather|knit/i.test(input.material)) {
    warmth += 1;
  }
  if (input.material && /linen|silk/i.test(input.material)) {
    warmth -= 1;
  }

  return Math.max(1, Math.min(5, warmth));
}

function dedupeTags(tags: string[]) {
  return [...new Set(tags.map((tag) => tag.trim()).filter(Boolean))];
}

function tagsFor(
  category: GarmentCategory,
  pattern: GarmentPattern,
  season: Season,
  material: string | null
) {
  return dedupeTags([
    "AI processed",
    category === "TOP" ? "upper-body" : "",
    category === "BOTTOM" ? "lower-body" : "",
    category === "OUTERWEAR" ? "layering" : "",
    pattern !== "SOLID" ? "pattern detail" : "",
    season === "WINTER" ? "cold-weather" : "",
    material ?? ""
  ]);
}

function extractResponseText(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const record = payload as {
    output_text?: unknown;
    output?: Array<{
      content?: Array<{
        text?: unknown;
        json?: unknown;
      }>;
    }>;
    choices?: Array<{
      message?: {
        content?: unknown;
      };
    }>;
  };

  if (typeof record.output_text === "string" && record.output_text.trim()) {
    return record.output_text;
  }

  for (const item of record.output ?? []) {
    for (const content of item.content ?? []) {
      if (typeof content.text === "string" && content.text.trim()) {
        return content.text;
      }

      if (content.json && typeof content.json === "object") {
        return JSON.stringify(content.json);
      }
    }
  }

  const choiceContent = record.choices?.[0]?.message?.content;
  if (typeof choiceContent === "string" && choiceContent.trim()) {
    return choiceContent;
  }

  return null;
}

function extractJsonBlock(text: string): string | null {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim();
  if (fenced) {
    return fenced;
  }

  const objectMatch = trimmed.match(/\{[\s\S]*\}/);
  if (objectMatch) {
    return objectMatch[0];
  }

  return null;
}

function buildSuggestedExtraction(category: GarmentCategory) {
  switch (category) {
    case "TOP":
    case "OUTERWEAR":
      return {
        focus: "upper" as const,
        crop: { x: 0.16, y: 0.22, width: 0.68, height: 0.38 },
        note: "The crop is pushed lower so the face stays out and the upper garment keeps more of its real silhouette."
      };
    case "BOTTOM":
      return {
        focus: "lower" as const,
        crop: { x: 0.18, y: 0.5, width: 0.64, height: 0.34 },
        note: "The crop stays on the lower half so trousers and skirts can be saved without pulling in the torso."
      };
    case "DRESS":
      return {
        focus: "full" as const,
        crop: { x: 0.14, y: 0.16, width: 0.72, height: 0.66 },
        note: "Dresses keep most of the torso and lower shape so the final save still looks like the original garment."
      };
    case "SHOES":
      return {
        focus: "shoes" as const,
        crop: { x: 0.18, y: 0.7, width: 0.64, height: 0.2 },
        note: "The crop moves low to focus on footwear."
      };
    case "ACCESSORY":
      return {
        focus: "accessory" as const,
        crop: { x: 0.26, y: 0.24, width: 0.48, height: 0.3 },
        note: "The crop tightens around smaller items such as bags, belts, or jewelry."
      };
    default:
      return {
        focus: "auto" as const,
        crop: { x: 0.12, y: 0.18, width: 0.76, height: 0.62 },
        note: "A balanced center crop will be used."
      };
  }
}

function buildHeuristicMetadata(input: {
  name?: string;
  imageUrl: string;
  hint?: string;
}) {
  const combined = `${input.name ?? ""} ${input.hint ?? ""}`.trim();
  const color = inferColor(combined);
  const category = inferCategory(combined);
  const pattern = inferPattern(combined);
  const season = inferSeason(combined);
  const material = inferMaterial(combined);
  const warmth = inferWarmth({ category, season, material });

  return {
    name: input.name || `${color.en} ${categoryLabel[category]}`,
    category,
    color: color.value,
    colorHex: color.hex,
    pattern,
    season,
    material,
    warmth,
    tags: tagsFor(category, pattern, season, material)
  } satisfies GarmentProcessingResult["metadata"];
}

function buildProcessingResult(input: {
  imageUrl: string;
  metadata: GarmentProcessingResult["metadata"];
  provider: NonNullable<GarmentProcessingResult["provider"]>;
  sourceLabel: string;
}): GarmentProcessingResult {
  const extraction = buildSuggestedExtraction(input.metadata.category);

  return {
    provider: input.provider,
    originalUrl: input.imageUrl,
    cutoutUrl: input.imageUrl,
    flatLayUrl: input.imageUrl,
    cleanedPreviewUrl: input.imageUrl,
    metadata: input.metadata,
    extraction,
    pipeline: [
      {
        stage: "Metadata extraction",
        status: "done",
        note: `${input.sourceLabel} generated editable garment fields from the uploaded image.`
      },
      {
        stage: "Garment-focused crop suggestion",
        status: "done",
        note: extraction.note
      },
      {
        stage: "Photo-preserving preview",
        status: "ready",
        note: "The workflow keeps the real photo look instead of collapsing into a silhouette-only output."
      },
      {
        stage: "Manual refinement",
        status: "ready",
        note: "Users can still adjust material, warmth, title, and notes before saving."
      }
    ],
    nextActions: [
      "Review the crop focus",
      "Confirm the color and material",
      "Save the cleaned result to the wardrobe"
    ]
  };
}

async function analyzeGarmentMetadataWithOpenAI(input: {
  imageUrl: string;
  name?: string;
  hint?: string;
}) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return null;
  }

  const model = process.env.OPENAI_VISION_MODEL || "gpt-4o-mini";
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: [
                "Analyze this garment photo and return strict JSON only. ALL text fields must be in English.",
                "Infer the most important visible garment even if this is a full-body image.",
                "The name field must be a short English garment name like 'Green knit sweater' or 'Navy chinos'.",
                input.name ? `Draft garment name: ${input.name}` : "",
                input.hint ? `User hint: ${input.hint}` : "",
                "Allowed category values: TOP, BOTTOM, OUTERWEAR, DRESS, SHOES, ACCESSORY",
                `Allowed color values: ${colorOptions.map((item) => item.value).join(", ")}`,
                "Allowed pattern values: SOLID, STRIPED, CHECKED, PRINTED, TEXTURED",
                "Allowed season values: SPRING, SUMMER, AUTUMN, WINTER",
                "warmth must be an integer from 1 to 5.",
                "focus must be one of: upper, lower, full, shoes, accessory, auto."
              ]
                .filter(Boolean)
                .join("\n")
            },
            {
              type: "input_image",
              image_url: input.imageUrl,
              detail: "low"
            }
          ]
        }
      ],
      text: {
        format: {
          type: "json_schema",
          name: "garment_intake",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            properties: {
              name: { type: "string" },
              category: {
                type: "string",
                enum: ["TOP", "BOTTOM", "OUTERWEAR", "DRESS", "SHOES", "ACCESSORY"]
              },
              color: {
                type: "string",
                enum: colorOptions.map((item) => item.value)
              },
              pattern: {
                type: "string",
                enum: ["SOLID", "STRIPED", "CHECKED", "PRINTED", "TEXTURED"]
              },
              season: {
                type: "string",
                enum: ["SPRING", "SUMMER", "AUTUMN", "WINTER"]
              },
              material: {
                anyOf: [{ type: "string" }, { type: "null" }]
              },
              warmth: { type: "integer", minimum: 1, maximum: 5 },
              tags: {
                type: "array",
                items: { type: "string" },
                maxItems: 8
              },
              focus: {
                type: "string",
                enum: ["upper", "lower", "full", "shoes", "accessory", "auto"]
              }
            },
            required: [
              "name",
              "category",
              "color",
              "pattern",
              "season",
              "material",
              "warmth",
              "tags",
              "focus"
            ]
          }
        }
      }
    }),
    signal: AbortSignal.timeout(30000)
  });

  if (!response.ok) {
    throw new Error(`OpenAI HTTP ${response.status}`);
  }

  const payload = (await response.json()) as unknown;
  const text = extractResponseText(payload);

  if (!text) {
    throw new Error("OpenAI did not return structured garment metadata.");
  }

  const parsed = JSON.parse(extractJsonBlock(text) ?? text) as {
    name: string;
    category: GarmentCategory;
    color: string;
    pattern: GarmentPattern;
    season: Season;
    material: string | null;
    warmth: number;
    tags: string[];
    focus: "upper" | "lower" | "full" | "shoes" | "accessory" | "auto";
  };

  const extraction = buildSuggestedExtraction(parsed.category);

  return {
    metadata: {
      name: parsed.name,
      category: parsed.category,
      color: parsed.color,
      colorHex: colorOptions.find((item) => item.value === parsed.color)?.hex ?? "#1c1c1a",
      pattern: parsed.pattern,
      season: parsed.season,
      material: parsed.material,
      warmth: Math.max(1, Math.min(5, parsed.warmth)),
      tags: dedupeTags(["vision analyzed", ...(parsed.tags ?? []), parsed.material ?? ""])
    } satisfies GarmentProcessingResult["metadata"],
    extraction:
      parsed.focus === extraction.focus
        ? extraction
        : {
            ...extraction,
            focus: parsed.focus
          }
  };
}

async function analyzeGarmentMetadataWithQwen(input: {
  imageUrl: string;
  name?: string;
  hint?: string;
}) {
  const apiKey = process.env.DASHSCOPE_API_KEY;

  if (!apiKey) {
    return null;
  }

  const model = process.env.QWEN_VL_MODEL || "qwen-vl-max";
  const prompt = [
    "Analyze this garment photo and return strict JSON only. ALL text fields must be in English.",
    "Infer the most important visible garment even if this is a full-body image.",
    "The name field must be a short English garment name like 'Green knit sweater' or 'Navy chinos'.",
    input.name ? `Draft garment name: ${input.name}` : "",
    input.hint ? `User hint: ${input.hint}` : "",
    "Allowed category values: TOP, BOTTOM, OUTERWEAR, DRESS, SHOES, ACCESSORY",
    `Allowed color values: ${colorOptions.map((item) => item.value).join(", ")}`,
    "Allowed pattern values: SOLID, STRIPED, CHECKED, PRINTED, TEXTURED",
    "Allowed season values: SPRING, SUMMER, AUTUMN, WINTER",
    "warmth must be an integer from 1 to 5.",
    "focus must be one of: upper, lower, full, shoes, accessory, auto.",
    "Return ONLY valid JSON in this exact structure:",
    "{",
    '  "name": "Green knit sweater",',
    '  "category": "TOP",',
    '  "color": "Green",',
    '  "pattern": "TEXTURED",',
    '  "season": "AUTUMN",',
    '  "material": "Wool",',
    '  "warmth": 4,',
    '  "tags": ["knit", "soft texture"],',
    '  "focus": "upper"',
    "}",
    "Return only the JSON, with no markdown."
  ]
    .filter(Boolean)
    .join("\n");

  const response = await fetch(
    "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          {
            role: "user",
            content: [
              { type: "image_url", image_url: { url: input.imageUrl } },
              { type: "text", text: prompt }
            ]
          }
        ]
      }),
      signal: AbortSignal.timeout(45000)
    }
  );

  if (!response.ok) {
    throw new Error(`Qwen HTTP ${response.status}`);
  }

  const payload = (await response.json()) as unknown;
  const text = extractResponseText(payload);
  const jsonText = text ? extractJsonBlock(text) : null;

  if (!jsonText) {
    throw new Error("Qwen did not return structured garment metadata.");
  }

  const parsed = JSON.parse(jsonText) as {
    name: string;
    category: GarmentCategory;
    color: string;
    pattern: GarmentPattern;
    season: Season;
    material: string | null;
    warmth: number;
    tags: string[];
    focus: "upper" | "lower" | "full" | "shoes" | "accessory" | "auto";
  };

  const normalizedColor =
    colorOptions.find((item) => item.value.toLowerCase() === parsed.color?.toLowerCase()) ??
    null;
  const extraction = buildSuggestedExtraction(parsed.category);

  return {
    metadata: {
      name: parsed.name,
      category: parsed.category,
      color: normalizedColor?.value ?? parsed.color,
      colorHex: normalizedColor?.hex ?? "#1c1c1a",
      pattern: parsed.pattern,
      season: parsed.season,
      material: parsed.material,
      warmth: Math.max(1, Math.min(5, parsed.warmth)),
      tags: dedupeTags(["vision analyzed", ...(parsed.tags ?? []), parsed.material ?? ""])
    } satisfies GarmentProcessingResult["metadata"],
    extraction:
      parsed.focus === extraction.focus
        ? extraction
        : {
            ...extraction,
            focus: parsed.focus
          }
  };
}

export function processGarmentPhotoHeuristic(input: {
  name?: string;
  imageUrl: string;
  hint?: string;
}): GarmentProcessingResult {
  return buildProcessingResult({
    imageUrl: input.imageUrl,
    metadata: buildHeuristicMetadata(input),
    provider: "heuristic",
    sourceLabel: "Fallback heuristic"
  });
}

export async function processGarmentPhoto(input: {
  name?: string;
  imageUrl: string;
  hint?: string;
}): Promise<GarmentProcessingResult> {
  const heuristic = buildHeuristicMetadata(input);

  try {
    const qwenMetadata = await analyzeGarmentMetadataWithQwen(input);

    if (qwenMetadata) {
      return {
        ...buildProcessingResult({
          imageUrl: input.imageUrl,
          metadata: qwenMetadata.metadata,
          provider: "qwen",
          sourceLabel: "Qwen vision"
        }),
        extraction: qwenMetadata.extraction
      };
    }
  } catch {
    // Keep uploads usable when remote vision is unavailable.
  }

  try {
    const aiMetadata = await analyzeGarmentMetadataWithOpenAI(input);

    if (aiMetadata) {
      return {
        ...buildProcessingResult({
          imageUrl: input.imageUrl,
          metadata: aiMetadata.metadata,
          provider: "openai",
          sourceLabel: "Vision model"
        }),
        extraction: aiMetadata.extraction
      };
    }
  } catch {
    // Keep uploads usable when remote vision is unavailable.
  }

  return buildProcessingResult({
    imageUrl: input.imageUrl,
    metadata: heuristic,
    provider: "heuristic",
    sourceLabel: "Fallback heuristic"
  });
}

export function parseBodyPhoto(input: {
  pose?: "front" | "casual" | "power";
  topColorHex?: string;
  bottomColorHex?: string;
}): BodyParsingResult {
  return {
    silhouetteUrl: createBodyParseArtwork(input),
    keypoints: [
      { name: "leftShoulder", x: 42, y: 68 },
      { name: "rightShoulder", x: 118, y: 68 },
      { name: "waist", x: 80, y: 112 },
      { name: "leftKnee", x: 60, y: 174 },
      { name: "rightKnee", x: 100, y: 174 }
    ],
    segments: [
      { name: "upperBody", coverage: 34 },
      { name: "lowerBody", coverage: 28 },
      { name: "arms", coverage: 12 },
      { name: "background", coverage: 26 }
    ],
    notes: [
      "Body landmarks are ready for preview alignment.",
      "This is still a lightweight body parser rather than a production segmentation model.",
      "Even lighting and a front-facing pose will improve preview stability."
    ]
  };
}

export function buildVirtualTryOn(input: {
  pose?: "front" | "casual" | "power";
  title: string;
  garments: GarmentCardData[];
}): VirtualTryOnResult {
  const top = input.garments.find((item) => ["TOP", "DRESS"].includes(item.category));
  const bottom = input.garments.find((item) => item.category === "BOTTOM");
  const outerwear = input.garments.find((item) => item.category === "OUTERWEAR");

  const bodyParsing = parseBodyPhoto({
    pose: input.pose,
    topColorHex: top?.colorHex,
    bottomColorHex: bottom?.colorHex
  });

  return {
    previewUrl: createTryOnArtwork({
      pose: input.pose,
      title: input.title,
      topColorHex: top?.colorHex,
      bottomColorHex: bottom?.colorHex,
      outerwearColorHex: outerwear?.colorHex,
      accentColorHex: top?.colorHex ?? outerwear?.colorHex
    }),
    bodyParsing,
    stylingNotes: [
      "Keep the visual focus near the upper body if this look is meant for photos or calls.",
      outerwear
        ? "The extra layer adds structure and makes the outfit read more intentional."
        : "Without outerwear the result feels lighter and more relaxed."
    ],
    blendSteps: [
      "Body landmark placement",
      "Garment-region alignment",
      "Edge smoothing and preview blending",
      "Shadow and contrast compensation"
    ],
    score: 88
  };
}

function seasonSupportsWeather(season: Season, temperatureC: number) {
  if (temperatureC <= 8) {
    return season === "WINTER" || season === "AUTUMN";
  }
  if (temperatureC <= 18) {
    return season !== "SUMMER";
  }
  if (temperatureC <= 26) {
    return season !== "WINTER";
  }
  return season === "SUMMER" || season === "SPRING";
}

function containsCJK(text: string) {
  return /[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/.test(text);
}

function ensureEnglishName(garment: GarmentCardData) {
  if (!containsCJK(garment.name)) {
    return garment.name;
  }
  const colorLabel = colorOptions.find((c) => c.value === garment.color)?.en ?? garment.color;
  const catLabel = categoryLabel[garment.category] ?? "piece";
  return `${colorLabel} ${catLabel}`;
}

function buildWeatherSummary(weather: ResolvedDailyWeather) {
  if (weather.raining && weather.temperatureC <= 10) {
    return "Cold rain suggests warmer layers and easier-care shoes.";
  }
  if (weather.raining) {
    return "Rain is expected, so cleaner and easier-care combinations are safer.";
  }
  if (weather.temperatureC >= 28) {
    return "The day is hot, so lighter fabrics and less layering will feel better.";
  }
  if (weather.temperatureC <= 10) {
    return "The temperature is low, so an extra layer is recommended.";
  }
  return "The weather is stable enough for more styling freedom.";
}

function prioritizeStyleSignal(
  outfits: DailyRecommendationResult["recommendations"],
  signal: StyleSignal
) {
  return [...outfits].sort((left, right) => {
    const scoreFor = (outfit: DailyRecommendationResult["recommendations"][number]) => {
      const matchesLucky = outfit.garments.some((garment) =>
        signal.palette.includes(garment.color)
      )
        ? 6
        : 0;
      const hitsAvoid = outfit.garments.some((garment) =>
        signal.avoidPalette.includes(garment.color)
      )
        ? 5
        : 0;
      const dormantBoost = outfit.garments.reduce(
        (sum, garment) => sum + daysSince(garment.lastWornAt),
        0
      );

      return outfit.score + matchesLucky - hitsAvoid + dormantBoost / 10;
    };

    return scoreFor(right) - scoreFor(left);
  });
}

export async function buildDailyEngine(input: {
  occasion: Occasion;
  weather: ResolvedDailyWeather;
  styleSignal?: StyleSignal;
}): Promise<DailyRecommendationResult> {
  const wardrobe = await getWardrobeData();
  const base = await getRecommendations(input.occasion);
  const styleSignal = input.styleSignal ?? (await resolveStyleSignal());
  const filtered = base.filter((outfit) =>
    outfit.garments.every((garment) =>
      seasonSupportsWeather(garment.season, input.weather.temperatureC)
    )
  );
  const weatherReady = filtered.length ? filtered : base;
  const sorted = prioritizeStyleSignal(weatherReady, styleSignal);
  const aiReady = await enhanceRecommendationsWithAI({
    occasion: input.occasion,
    outfits: sorted.slice(0, 3),
    city: input.weather.city,
    weatherSummary: buildWeatherSummary(input.weather),
    styleKeywords: styleSignal.palette,
    mode: "daily"
  });

  const reminders = wardrobe
    .filter((garment) => daysSince(garment.lastWornAt) > 45)
    .slice(0, 3)
    .map((garment) => `Bring ${ensureEnglishName(garment)} back soon. It has been dormant for a while.`);

  if (input.weather.raining) {
    reminders.unshift("Rain is expected, so start with easier-care shoes.");
  }

  reminders.unshift(styleSignal.summary);

  return {
    weather: {
      city: input.weather.city,
      summary: buildWeatherSummary(input.weather),
      temperatureC: input.weather.temperatureC,
      raining: input.weather.raining,
      source: input.weather.source,
      provider: input.weather.provider,
      timezone: input.weather.timezone,
      fetchedAt: input.weather.fetchedAt,
      notes: input.weather.notes
    },
    styleSignal,
    recommendations: aiReady,
    reminders,
    templates: [
      {
        title: "Workday rotation",
        count: 5,
        description: "Balanced around commute styling, current weather, and repetition control."
      },
      {
        title: "Weekend switch-up",
        count: 3,
        description: "A lighter set of combinations with more visual variety."
      },
      {
        title: "Comfort-first fallback",
        count: 2,
        description: "Lower-decision looks for quick mornings."
      }
    ]
  };
}

export type GarmentSegment = {
  id: "upper" | "lower";
  category: "TOP" | "BOTTOM";
  label: string;
  crop: { x: number; y: number; width: number; height: number };
  color: string;
  colorHex: string;
  name: string;
  pattern: GarmentPattern;
  season: Season;
  material: string | null;
  warmth: number;
};

export type GarmentSplitResult = {
  segments: GarmentSegment[];
  note: string;
};

export async function analyzeGarmentSplitWithQwen(input: {
  imageUrl: string;
  hint?: string;
}): Promise<GarmentSplitResult | null> {
  const apiKey = process.env.DASHSCOPE_API_KEY;
  if (!apiKey) {
    return null;
  }

  const model = process.env.QWEN_VL_MODEL || "qwen-vl-max";

  const prompt = [
    "You are a fashion garment segmentation assistant. Analyze this full-body clothing photo.",
    "Identify the TOP garment (shirt, sweater, jacket, etc.) and the BOTTOM garment (pants, skirt, shorts, etc.).",
    "For each garment, return a bounding box in normalized coordinates (0-1 range relative to image dimensions):",
    "  x: left edge ratio, y: top edge ratio, width: box width ratio, height: box height ratio.",
    "Also identify: name (short English name like 'Green knit sweater'), color, pattern, season, material, warmth.",
    `Allowed color values: ${colorOptions.map((c) => c.value).join(", ")}`,
    "Allowed pattern values: SOLID, STRIPED, CHECKED, PRINTED, TEXTURED",
    "Allowed season values: SPRING, SUMMER, AUTUMN, WINTER",
    "warmth: integer 1-5.",
    input.hint ? `User hint: ${input.hint}` : "",
    "",
    "Return ONLY valid JSON in this exact structure:",
    '{',
    '  "segments": [',
    '    {',
    '      "id": "upper",',
    '      "category": "TOP",',
    '      "label": "Detected top",',
    '      "crop": { "x": 0.15, "y": 0.10, "width": 0.70, "height": 0.35 },',
    '      "color": "Green",',
    '      "colorHex": "#5a7a5a",',
    '      "name": "Green knit sweater",',
    '      "pattern": "SOLID",',
    '      "season": "AUTUMN",',
    '      "material": "Wool",',
    '      "warmth": 4',
    '    },',
    '    {',
    '      "id": "lower",',
    '      "category": "BOTTOM",',
    '      "label": "Detected bottom",',
    '      "crop": { "x": 0.18, "y": 0.48, "width": 0.64, "height": 0.40 },',
    '      "color": "Beige",',
    '      "colorHex": "#c8b89a",',
    '      "name": "Beige wide trousers",',
    '      "pattern": "SOLID",',
    '      "season": "AUTUMN",',
    '      "material": "Cotton",',
    '      "warmth": 3',
    '    }',
    '  ],',
    '  "note": "Full-body photo split into green sweater (upper) and beige trousers (lower)."',
    '}',
    "",
    "The bounding boxes must tightly fit each garment. Do NOT overlap them significantly.",
    "Make sure crop coordinates are reasonable: top garment usually y in 0.05-0.30, bottom garment y in 0.40-0.60.",
    "Return ONLY the JSON, no markdown, no explanation outside the JSON."
  ].filter(Boolean).join("\n");

  const body = {
    model,
    messages: [
      {
        role: "user",
        content: [
          { type: "image_url", image_url: { url: input.imageUrl } },
          { type: "text", text: prompt }
        ]
      }
    ]
  };

  try {
    const response = await fetch(
      "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(60000)
      }
    );

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      console.error(`Qwen API error ${response.status}: ${errorText}`);
      return null;
    }

    const payload = await response.json() as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const rawText = payload?.choices?.[0]?.message?.content ?? "";

    if (!rawText) {
      console.error("Qwen returned no text content");
      return null;
    }

    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error("No JSON found in Qwen response");
      return null;
    }

    const parsed = JSON.parse(jsonMatch[0]) as GarmentSplitResult;

    if (!parsed.segments || !Array.isArray(parsed.segments) || parsed.segments.length === 0) {
      console.error("Qwen returned no segments");
      return null;
    }

    const validSegments = parsed.segments
      .filter((seg) => seg.crop && seg.id && seg.category)
      .map((seg) => {
        const matchedColor = colorOptions.find(
          (c) => c.value.toLowerCase() === (seg.color ?? "").toLowerCase()
        );
        return {
          ...seg,
          crop: {
            x: clampUnit(seg.crop.x),
            y: clampUnit(seg.crop.y),
            width: clampUnit(seg.crop.width, 0.1),
            height: clampUnit(seg.crop.height, 0.1)
          },
          color: matchedColor?.value ?? seg.color ?? colorOptions[0]!.value,
          colorHex: matchedColor?.hex ?? seg.colorHex ?? "#1c1c1a",
          pattern: (["SOLID", "STRIPED", "CHECKED", "PRINTED", "TEXTURED"].includes(seg.pattern) ? seg.pattern : "SOLID") as GarmentPattern,
          season: (["SPRING", "SUMMER", "AUTUMN", "WINTER"].includes(seg.season) ? seg.season : "SPRING") as Season,
          warmth: Math.max(1, Math.min(5, seg.warmth ?? 3))
        };
      });

    return {
      segments: validSegments,
      note: parsed.note ?? "AI segmentation complete."
    };
  } catch (error) {
    console.error("Qwen garment split failed:", error);
    return null;
  }
}

function clampUnit(value: number, min = 0): number {
  return Math.max(min, Math.min(1, value ?? 0));
}
