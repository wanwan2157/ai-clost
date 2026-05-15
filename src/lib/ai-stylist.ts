import type { AssistantIntent, Occasion } from "@/lib/domain";
import type {
  AssistantResponse,
  GarmentCardData,
  OutfitRecommendation
} from "@/lib/types";

type AITextProvider = "qwen" | "openai";

type OutfitRefinement = {
  id: string;
  title?: string;
  summary?: string;
  stylistNote?: string;
  reasons?: string[];
  tags?: string[];
};

type RecommendationRefinementPayload = {
  outfits: OutfitRefinement[];
};

type AssistantRefinementPayload = {
  answer: string;
  followUpPrompts: string[];
};

type TextProviderConfig = {
  provider: AITextProvider;
  apiKey: string;
  model: string;
};

function dedupeText(items: string[]) {
  return [...new Set(items.map((item) => item.trim()).filter(Boolean))];
}

function getTextProviderConfig(): TextProviderConfig | null {
  if (process.env.VITEST || process.env.NODE_ENV === "test") {
    return null;
  }

  const qwenKey = process.env.DASHSCOPE_API_KEY?.trim();
  if (qwenKey) {
    return {
      provider: "qwen",
      apiKey: qwenKey,
      model: process.env.QWEN_TEXT_MODEL?.trim() || "qwen-plus"
    };
  }

  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  if (openAiKey) {
    return {
      provider: "openai",
      apiKey: openAiKey,
      model:
        process.env.OPENAI_TEXT_MODEL?.trim() ||
        process.env.OPENAI_VISION_MODEL?.trim() ||
        "gpt-4o-mini"
    };
  }

  return null;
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

async function runTextModelJson<T>(input: {
  system: string;
  user: string;
}): Promise<{ data: T | null; provider: AITextProvider | null }> {
  const config = getTextProviderConfig();
  if (!config) {
    return { data: null, provider: null };
  }

  try {
    if (config.provider === "qwen") {
      const qwenBody = {
        model: config.model,
        temperature: 0.4,
        messages: [
          { role: "system", content: input.system },
          { role: "user", content: input.user }
        ]
      };

      const response = await fetch("https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(qwenBody),
        signal: AbortSignal.timeout(25000)
      });

      if (!response.ok) {
        throw new Error(`Qwen HTTP ${response.status}`);
      }

      const payload = (await response.json()) as unknown;
      const text = extractResponseText(payload);
      const jsonText = text ? extractJsonBlock(text) : null;
      return {
        data: jsonText ? (JSON.parse(jsonText) as T) : null,
        provider: "qwen"
      };
    }

    const openAiBody = {
      model: config.model,
      input: [
        {
          role: "system",
          content: [{ type: "input_text", text: input.system }]
        },
        {
          role: "user",
          content: [{ type: "input_text", text: input.user }]
        }
      ]
    };

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(openAiBody),
      signal: AbortSignal.timeout(25000)
    });

    if (!response.ok) {
      throw new Error(`OpenAI HTTP ${response.status}`);
    }

    const payload = (await response.json()) as unknown;
    const text = extractResponseText(payload);
    const jsonText = text ? extractJsonBlock(text) : null;

    return {
      data: jsonText ? (JSON.parse(jsonText) as T) : null,
      provider: "openai"
    };
  } catch {
    return { data: null, provider: null };
  }
}

function compactGarment(garment: GarmentCardData) {
  return {
    id: garment.id,
    name: garment.name,
    category: garment.category,
    color: garment.color,
    pattern: garment.pattern,
    season: garment.season,
    material: garment.material,
    tags: garment.tags.slice(0, 4)
  };
}

function compactOutfit(outfit: OutfitRecommendation) {
  return {
    id: outfit.id,
    title: outfit.title,
    summary: outfit.summary,
    stylistNote: outfit.stylistNote,
    reasons: outfit.reasons,
    tags: outfit.tags,
    garments: outfit.garments.map(compactGarment)
  };
}

export async function enhanceRecommendationsWithAI(input: {
  occasion: Occasion;
  outfits: OutfitRecommendation[];
  city?: string | null;
  styleKeywords?: string[];
  weatherSummary?: string;
  mode: "dashboard" | "outfits" | "detail" | "daily" | "assistant";
}): Promise<OutfitRecommendation[]> {
  if (!input.outfits.length) {
    return input.outfits;
  }

  const { data, provider } = await runTextModelJson<RecommendationRefinementPayload>({
    system: [
      "You are StyleMate, an AI wardrobe stylist.",
      "Rewrite outfit recommendations in polished natural English.",
      "Use ONLY the garments and wardrobe information provided.",
      "Do not invent unavailable items, brands, events, or weather facts.",
      "Keep titles short and elegant.",
      "Keep summaries to one or two sentences.",
      "Keep stylist notes practical and specific.",
      "Return JSON only in the form {\"outfits\":[...]}."
    ].join(" "),
    user: JSON.stringify({
      mode: input.mode,
      occasion: input.occasion,
      city: input.city ?? null,
      styleKeywords: input.styleKeywords ?? [],
      weatherSummary: input.weatherSummary ?? null,
      outfits: input.outfits.slice(0, 6).map(compactOutfit)
    })
  });

  if (!data?.outfits?.length || !provider) {
    return input.outfits;
  }

  const byId = new Map(data.outfits.map((outfit) => [outfit.id, outfit]));

  return input.outfits.map((outfit) => {
    const refinement = byId.get(outfit.id);
    if (!refinement) {
      return outfit;
    }

    return {
      ...outfit,
      title: refinement.title?.trim() || outfit.title,
      summary: refinement.summary?.trim() || outfit.summary,
      stylistNote: refinement.stylistNote?.trim() || outfit.stylistNote,
      reasons: dedupeText(
        (refinement.reasons?.length ? refinement.reasons : outfit.reasons).slice(0, 4)
      ),
      tags: dedupeText([
        ...(refinement.tags?.length ? refinement.tags : outfit.tags),
        "AI refined",
        provider === "qwen" ? "Qwen stylist" : "OpenAI stylist"
      ]),
      aiSource: provider
    };
  });
}

export async function refineAssistantReplyWithAI(input: {
  query: string;
  occasion: Occasion;
  intent: AssistantIntent;
  matchedGarments: GarmentCardData[];
  suggestions: OutfitRecommendation[];
  baseAnswer: string;
  frameSummary?: string;
}): Promise<Pick<AssistantResponse, "answer" | "followUpPrompts" | "aiSource"> | null> {
  const { data, provider } = await runTextModelJson<AssistantRefinementPayload>({
    system: [
      "You are StyleMate, an AI wardrobe assistant.",
      "Write a concise but helpful reply in natural English.",
      "Use ONLY the provided wardrobe matches, frame summary, and outfit suggestions.",
      "Do not invent extra garments or facts.",
      "Return JSON only in the form {\"answer\":\"...\",\"followUpPrompts\":[...]}."
    ].join(" "),
    user: JSON.stringify({
      query: input.query,
      occasion: input.occasion,
      intent: input.intent,
      baseAnswer: input.baseAnswer,
      frameSummary: input.frameSummary ?? null,
      matchedGarments: input.matchedGarments.slice(0, 5).map(compactGarment),
      suggestions: input.suggestions.slice(0, 3).map(compactOutfit)
    })
  });

  if (!data?.answer || !provider) {
    return null;
  }

  return {
    answer: data.answer.trim(),
    followUpPrompts: dedupeText((data.followUpPrompts ?? []).slice(0, 4)),
    aiSource: provider
  };
}
