import { describe, expect, it } from "vitest";

import { buildTopBottomSplitCrops, isLikelyFullBodyUpload } from "./client-image";

describe("client image helpers", () => {
  it("flags tall images as likely full-body uploads", () => {
    expect(isLikelyFullBodyUpload({ width: 900, height: 1500 })).toBe(true);
    expect(isLikelyFullBodyUpload({ width: 1400, height: 1000 })).toBe(false);
  });

  it("creates two bounded split crops for top and bottom", () => {
    const crops = buildTopBottomSplitCrops();

    expect(crops).toHaveLength(2);
    expect(crops[0]?.category).toBe("TOP");
    expect(crops[1]?.category).toBe("BOTTOM");

    for (const crop of crops) {
      expect(crop.crop.x).toBeGreaterThanOrEqual(0);
      expect(crop.crop.y).toBeGreaterThanOrEqual(0);
      expect(crop.crop.width).toBeGreaterThan(0);
      expect(crop.crop.height).toBeGreaterThan(0);
      expect(crop.crop.x + crop.crop.width).toBeLessThanOrEqual(1);
      expect(crop.crop.y + crop.crop.height).toBeLessThanOrEqual(1);
    }
  });
});
