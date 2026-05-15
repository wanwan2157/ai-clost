import { describe, expect, it } from "vitest";

import {
  analyzeGarmentSplitWithQwen,
  processGarmentPhotoHeuristic
} from "./ai-engine";

describe("ai-engine heuristic and fallback behavior", () => {
  it("builds structured garment metadata from heuristic processing", () => {
    const result = processGarmentPhotoHeuristic({
      imageUrl: "data:image/png;base64,stub",
      hint: "Green knit sweater for autumn"
    });

    expect(result.metadata.name).toContain("Green");
    expect(result.metadata.category).toBe("TOP");
    expect(result.metadata.pattern).toBe("TEXTURED");
    expect(result.metadata.season).toBe("AUTUMN");
    expect(result.extraction.focus).toBe("upper");
    expect(result.extraction.crop.x).toBeGreaterThanOrEqual(0);
    expect(result.extraction.crop.y).toBeGreaterThanOrEqual(0);
    expect(result.extraction.crop.x + result.extraction.crop.width).toBeLessThanOrEqual(1);
    expect(result.extraction.crop.y + result.extraction.crop.height).toBeLessThanOrEqual(1);
  });

  it("returns null for Qwen garment split when DASHSCOPE_API_KEY is unavailable", async () => {
    const previous = process.env.DASHSCOPE_API_KEY;
    delete process.env.DASHSCOPE_API_KEY;

    try {
      const result = await analyzeGarmentSplitWithQwen({
        imageUrl: "data:image/png;base64,stub"
      });

      expect(result).toBeNull();
    } finally {
      if (previous) {
        process.env.DASHSCOPE_API_KEY = previous;
      }
    }
  });
});
