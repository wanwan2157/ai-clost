import { describe, expect, it } from "vitest";

import { assistantSearch, getRecommendations } from "./queries";

describe("wardrobe recommendation flows", () => {
  it("returns structured commute recommendations", async () => {
    const looks = await getRecommendations("COMMUTE");

    expect(looks.length).toBeGreaterThan(0);

    for (const look of looks.slice(0, 3)) {
      const hasDress = look.garments.some((item) => item.category === "DRESS");
      const hasTop = look.garments.some((item) => item.category === "TOP");
      const hasBottom = look.garments.some((item) => item.category === "BOTTOM");

      expect(hasDress || (hasTop && hasBottom)).toBe(true);
      expect(look.summary.length).toBeGreaterThan(20);
      expect(look.tags.length).toBeGreaterThan(0);
    }
  });

  it("returns English assistant guidance with suggestions", async () => {
    const result = await assistantSearch("Build me an interview outfit from my wardrobe");

    expect(result.answer.toLowerCase()).toContain("wardrobe");
    expect(result.suggestions.length).toBeGreaterThan(0);
    expect(result.followUpPrompts.length).toBeGreaterThan(0);
    expect(result.answer).not.toMatch(/[\u4e00-\u9fff]/);
  });
});
