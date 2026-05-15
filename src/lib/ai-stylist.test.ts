import { describe, expect, it } from "vitest";

import type { OutfitRecommendation } from "@/lib/types";

import {
  enhanceRecommendationsWithAI,
  refineAssistantReplyWithAI
} from "./ai-stylist";

const sampleOutfit: OutfitRecommendation = {
  id: "look-1",
  title: "Soft commute balance",
  occasion: "COMMUTE",
  score: 88,
  summary: "A balanced commute outfit with an easy layer and polished proportions.",
  stylistNote: "Keep the top neat and let the shoes stay simple.",
  garments: [
    {
      id: "garment-1",
      name: "Green knit sweater",
      category: "TOP",
      color: "Green",
      colorHex: "#4a8c5c",
      pattern: "TEXTURED",
      season: "AUTUMN",
      warmth: 4,
      wearCount: 2,
      lastWornAt: null,
      imageUrl: null,
      notes: null,
      brand: null,
      material: "Wool",
      tags: ["knit", "soft"],
      createdAt: "2026-04-20T00:00:00.000Z"
    },
    {
      id: "garment-2",
      name: "Beige trousers",
      category: "BOTTOM",
      color: "Beige",
      colorHex: "#c8b99a",
      pattern: "SOLID",
      season: "AUTUMN",
      warmth: 3,
      wearCount: 1,
      lastWornAt: null,
      imageUrl: null,
      notes: null,
      brand: null,
      material: "Cotton",
      tags: ["tailored"],
      createdAt: "2026-04-20T00:00:00.000Z"
    }
  ],
  reasons: [
    "The palette is calm and interview-safe.",
    "The proportions feel neat and balanced."
  ],
  tags: ["commute", "smart"],
  aiSource: "rule"
};

describe("ai stylist graceful fallback", () => {
  it("returns the original recommendations when no text model is configured", async () => {
    const result = await enhanceRecommendationsWithAI({
      occasion: "COMMUTE",
      outfits: [sampleOutfit],
      city: "Shanghai",
      styleKeywords: ["minimal"],
      mode: "outfits"
    });

    expect(result).toHaveLength(1);
    expect(result[0]?.title).toBe(sampleOutfit.title);
    expect(result[0]?.aiSource).toBe("rule");
  });

  it("returns null assistant refinement when no text model is configured", async () => {
    const result = await refineAssistantReplyWithAI({
      query: "Build me a work look",
      occasion: "COMMUTE",
      intent: "planning",
      matchedGarments: sampleOutfit.garments,
      suggestions: [sampleOutfit],
      baseAnswer: "I found a good wardrobe-based work option."
    });

    expect(result).toBeNull();
  });
});
