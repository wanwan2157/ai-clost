import { colorOptions } from "@/lib/content";
import {
  garmentCategories,
  garmentPatterns,
  seasons,
  type AssistantIntent,
  type GarmentCategory,
  type GarmentPattern,
  type Season
} from "@/lib/domain";
import { parseBodyPhoto, processGarmentPhotoHeuristic } from "@/lib/ai-engine";
import type { AssistantResponse, GarmentCardData } from "@/lib/types";
import { z } from "zod";

type FrameMode = "garment" | "look";
type PoseMode = "front" | "casual" | "power";

const colorValues = colorOptions.map((item) => item.value);

const frameVisionSchema = z.object({
  mode: z.enum(["garment", "look"]),
  summary: z.string().min(1),
  notes: z.array(z.string().min(1)).min(1).max(6),
  searchKeywords: z.array(z.string().min(1)).max(10).default([]),
  garment: z
    .object({
      name: z.string().min(1),
      category: z.enum(garmentCategories),
      color: z.enum(colorValues as [string, ...string[]]),
      pattern: z.enum(garmentPatterns),
      season: z.enum(seasons),
      tags: z.array(z.string().min(1)).max(8).default([])
    })
    .nullable()
    .default(null),
  look: z
    .object({
      pose: z.enum(["front", "casual", "power"]),
      visibleCategories: z.array(z.enum(garmentCategories)).max(6).default([]),
      dominantColors: z.array(z.enum(colorValues as [string, ...string[]])).max(6).default([]),
      topColor: z.enum(colorValues as [string, ...string[]]).nullable().default(null),
      bottomColor: z.enum(colorValues as [string, ...string[]]).nullable().default(null),
      vibe: z.string().min(1)
    })
    .nullable()
    .default(null)
});

export type FrameAnalysisContext = {
  provider: "heuristic" | "openai" | "qwen";
  model?: string;
  mode: FrameMode;
  confidence: "heuristic" | "model";
  summary: string;
  notes: string[];
  searchKeywords: string[];
  garmentHint?: {
    name: string;
    category: GarmentCategory;
    color: string;
    pattern: GarmentPattern;
    season: Season;
    tags: string[];
  };
  lookHint?: {
    pose: PoseMode;
    visibleCategories: GarmentCategory[];
    dominantColors: string[];
    topColor?: string | null;
    bottomColor?: string | null;
    vibe: string;
  };
};

function colorHexFor(color?: string | null) {
  return colorOptions.find((item) => item.value === color)?.hex;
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

function buildHeuristicFrameContext(input: {
  query: string;
  intent: AssistantIntent;
  frameImageUrl: string;
  preferredMode: FrameMode;
  preferredPose: PoseMode;
  fallbackNote?: string;
}): FrameAnalysisContext {
  if (input.preferredMode === "garment") {
    const processed = processGarmentPhotoHeuristic({
      imageUrl: input.frameImageUrl,
      hint: input.query
    });

    return {
      provider: "heuristic",
      mode: "garment",
      confidence: "heuristic",
      summary: `The current frame most likely contains a ${processed.metadata.color.toLowerCase()} ${processed.metadata.category.toLowerCase()}.`,
      notes: [
        ...(input.fallbackNote ? [input.fallbackNote] : []),
        "This is a lightweight local garment heuristic, so tighter framing improves results.",
        "Try to fill the frame with the clothing item instead of the face."
      ],
      searchKeywords: [
        processed.metadata.name,
        processed.metadata.color,
        processed.metadata.category,
        processed.metadata.pattern,
        processed.metadata.season,
        ...processed.metadata.tags
      ],
      garmentHint: {
        name: processed.metadata.name,
        category: processed.metadata.category,
        color: processed.metadata.color,
        pattern: processed.metadata.pattern,
        season: processed.metadata.season,
        tags: processed.metadata.tags
      }
    };
  }

  return {
    provider: "heuristic",
    mode: "look",
    confidence: "heuristic",
    summary: "The current frame was interpreted as a full look rather than a single garment.",
    notes: [
      ...(input.fallbackNote ? [input.fallbackNote] : []),
      `Preferred pose mode: ${input.preferredPose}`,
      "This path uses a lightweight body parser as a fallback."
    ],
    searchKeywords: [],
    lookHint: {
      pose: input.preferredPose,
      visibleCategories: [],
      dominantColors: [],
      vibe: input.intent === "style_check" ? "style-check" : "planning"
    }
  };
}

async function analyzeFrameWithOpenAI(input: {
  query: string;
  frameImageUrl: string;
  preferredMode: FrameMode;
  preferredPose: PoseMode;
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
                "You are the wardrobe app's visual frame analyzer.",
                "Analyze only this single frame and return strict JSON.",
                `User query: ${input.query}`,
                `Preferred mode: ${input.preferredMode}`,
                `Preferred pose: ${input.preferredPose}`,
                "Choose mode=garment when the frame mainly shows one piece of clothing or one accessory.",
                "Choose mode=look when the frame mainly shows a dressed person or a full outfit.",
                `Allowed colors: ${colorValues.join(", ")}`,
                `Allowed categories: ${garmentCategories.join(", ")}`,
                `Allowed patterns: ${garmentPatterns.join(", ")}`,
                `Allowed seasons: ${seasons.join(", ")}`
              ].join("\n")
            },
            {
              type: "input_image",
              image_url: input.frameImageUrl,
              detail: "low"
            }
          ]
        }
      ],
      text: {
        format: {
          type: "json_schema",
          name: "wardrobe_frame_analysis",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            properties: {
              mode: {
                type: "string",
                enum: ["garment", "look"]
              },
              summary: {
                type: "string"
              },
              notes: {
                type: "array",
                items: { type: "string" },
                minItems: 1,
                maxItems: 6
              },
              searchKeywords: {
                type: "array",
                items: { type: "string" },
                maxItems: 10
              },
              garment: {
                anyOf: [
                  {
                    type: "object",
                    additionalProperties: false,
                    properties: {
                      name: { type: "string" },
                      category: { type: "string", enum: [...garmentCategories] },
                      color: { type: "string", enum: [...colorValues] },
                      pattern: { type: "string", enum: [...garmentPatterns] },
                      season: { type: "string", enum: [...seasons] },
                      tags: {
                        type: "array",
                        items: { type: "string" },
                        maxItems: 8
                      }
                    },
                    required: ["name", "category", "color", "pattern", "season", "tags"]
                  },
                  { type: "null" }
                ]
              },
              look: {
                anyOf: [
                  {
                    type: "object",
                    additionalProperties: false,
                    properties: {
                      pose: {
                        type: "string",
                        enum: ["front", "casual", "power"]
                      },
                      visibleCategories: {
                        type: "array",
                        items: {
                          type: "string",
                          enum: [...garmentCategories]
                        },
                        maxItems: 6
                      },
                      dominantColors: {
                        type: "array",
                        items: {
                          type: "string",
                          enum: [...colorValues]
                        },
                        maxItems: 6
                      },
                      topColor: {
                        anyOf: [
                          { type: "string", enum: [...colorValues] },
                          { type: "null" }
                        ]
                      },
                      bottomColor: {
                        anyOf: [
                          { type: "string", enum: [...colorValues] },
                          { type: "null" }
                        ]
                      },
                      vibe: { type: "string" }
                    },
                    required: [
                      "pose",
                      "visibleCategories",
                      "dominantColors",
                      "topColor",
                      "bottomColor",
                      "vibe"
                    ]
                  },
                  { type: "null" }
                ]
              }
            },
            required: ["mode", "summary", "notes", "searchKeywords", "garment", "look"]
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
  const rawText = extractResponseText(payload);

  if (!rawText) {
    throw new Error("OpenAI did not return structured frame analysis.");
  }

  const parsed = frameVisionSchema.parse(JSON.parse(rawText));

  return {
    provider: "openai" as const,
    model,
    mode: parsed.mode,
    confidence: "model" as const,
    summary: parsed.summary,
    notes: parsed.notes,
    searchKeywords: parsed.searchKeywords,
    garmentHint: parsed.garment ?? undefined,
    lookHint: parsed.look ?? undefined
  } satisfies FrameAnalysisContext;
}

async function analyzeFrameWithQwen(input: {
  query: string;
  frameImageUrl: string;
  preferredMode: FrameMode;
  preferredPose: PoseMode;
}) {
  const apiKey = process.env.DASHSCOPE_API_KEY;

  if (!apiKey) {
    return null;
  }

  const model = process.env.QWEN_VL_MODEL || "qwen-vl-max";
  const prompt = [
    "You are the wardrobe app's visual frame analyzer.",
    "Analyze only this single frame and return strict JSON only.",
    `User query: ${input.query}`,
    `Preferred mode: ${input.preferredMode}`,
    `Preferred pose: ${input.preferredPose}`,
    "Choose mode=garment when the frame mainly shows one piece of clothing or one accessory.",
    "Choose mode=look when the frame mainly shows a dressed person or a full outfit.",
    `Allowed colors: ${colorValues.join(", ")}`,
    `Allowed categories: ${garmentCategories.join(", ")}`,
    `Allowed patterns: ${garmentPatterns.join(", ")}`,
    `Allowed seasons: ${seasons.join(", ")}`,
    "Return JSON only with this structure:",
    "{",
    '  "mode": "garment" | "look",',
    '  "summary": "short English summary",',
    '  "notes": ["note 1", "note 2"],',
    '  "searchKeywords": ["keyword"],',
    '  "garment": {',
    '    "name": "Green knit top",',
    '    "category": "TOP",',
    '    "color": "Green",',
    '    "pattern": "TEXTURED",',
    '    "season": "AUTUMN",',
    '    "tags": ["knit", "upper-body"]',
    "  } or null,",
    '  "look": {',
    '    "pose": "front" | "casual" | "power",',
    '    "visibleCategories": ["TOP", "BOTTOM"],',
    '    "dominantColors": ["Green", "Beige"],',
    '    "topColor": "Green" or null,',
    '    "bottomColor": "Beige" or null,',
    '    "vibe": "brief English vibe"',
    "  } or null",
    "}",
    "Use exact enum values where requested and keep everything in English.",
    "Return JSON only, with no markdown."
  ].join("\n");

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
              { type: "image_url", image_url: { url: input.frameImageUrl } },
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
  const rawText = extractResponseText(payload);
  const jsonText = rawText ? extractJsonBlock(rawText) : null;

  if (!jsonText) {
    throw new Error("Qwen did not return structured frame analysis.");
  }

  const parsed = frameVisionSchema.parse(JSON.parse(jsonText));

  return {
    provider: "qwen" as const,
    model,
    mode: parsed.mode,
    confidence: "model" as const,
    summary: parsed.summary,
    notes: parsed.notes,
    searchKeywords: parsed.searchKeywords,
    garmentHint: parsed.garment ?? undefined,
    lookHint: parsed.look ?? undefined
  } satisfies FrameAnalysisContext;
}

export async function analyzeLiveFrame(input: {
  query: string;
  intent: AssistantIntent;
  frameImageUrl: string;
  preferredMode: FrameMode;
  preferredPose: PoseMode;
}): Promise<FrameAnalysisContext> {
  const fallbackNotes: string[] = [];

  try {
    const qwenResult = await analyzeFrameWithQwen(input);

    if (qwenResult) {
      return qwenResult;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    fallbackNotes.push(
      `Qwen Vision failed, so another analyzer was used instead: ${message}`
    );
  }

  try {
    const openAiResult = await analyzeFrameWithOpenAI(input);

    if (openAiResult) {
      return openAiResult;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    fallbackNotes.push(
      `OpenAI Vision failed, so the local frame heuristic was used instead: ${message}`
    );
  }

  return buildHeuristicFrameContext({
    ...input,
    fallbackNote: fallbackNotes.length ? fallbackNotes.join(" ") : undefined
  });
}

function findGarmentColorHex(
  garments: GarmentCardData[],
  categories: GarmentCategory[]
) {
  return garments.find((garment) => categories.includes(garment.category))?.colorHex;
}

export function buildFrameAnalysis(input: {
  query: string;
  frameImageUrl: string;
  frameContext: FrameAnalysisContext;
  matchedGarments: GarmentCardData[];
  suggestions: AssistantResponse["suggestions"];
}): NonNullable<AssistantResponse["frameAnalysis"]> {
  if (input.frameContext.mode === "garment") {
    const garmentHint = input.frameContext.garmentHint;
    const hintText = garmentHint
      ? [
          garmentHint.name,
          garmentHint.color,
          garmentHint.category,
          garmentHint.pattern,
          garmentHint.season,
          ...garmentHint.tags
        ].join(" ")
      : input.query;
    const processed = processGarmentPhotoHeuristic({
      imageUrl: input.frameImageUrl,
      name: garmentHint?.name,
      hint: hintText
    });

    return {
      source: "live_frame",
      mode: "garment",
      confidence: input.frameContext.confidence,
      provider: input.frameContext.provider,
      model: input.frameContext.model,
      frameUrl: input.frameImageUrl,
      summary: input.frameContext.summary,
      notes: input.frameContext.notes,
      garmentProcessing: {
        cleanedPreviewUrl: processed.cleanedPreviewUrl,
        flatLayUrl: processed.flatLayUrl,
        metadata: processed.metadata
      }
    };
  }

  const rankedGarments =
    input.suggestions[0]?.garments.length
      ? input.suggestions[0].garments
      : input.matchedGarments;
  const pose = input.frameContext.lookHint?.pose ?? "casual";
  const bodyParsing = parseBodyPhoto({
    pose,
    topColorHex:
      colorHexFor(input.frameContext.lookHint?.topColor) ??
      findGarmentColorHex(rankedGarments, ["TOP", "OUTERWEAR", "DRESS"]),
    bottomColorHex:
      colorHexFor(input.frameContext.lookHint?.bottomColor) ??
      findGarmentColorHex(rankedGarments, ["BOTTOM"])
  });

  return {
    source: "live_frame",
    mode: "look",
    confidence: input.frameContext.confidence,
    provider: input.frameContext.provider,
    model: input.frameContext.model,
    frameUrl: input.frameImageUrl,
    summary: input.frameContext.summary,
    notes: [...input.frameContext.notes, ...bodyParsing.notes],
    bodyParsing
  };
}
