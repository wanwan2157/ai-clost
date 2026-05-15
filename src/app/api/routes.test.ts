import { describe, expect, it } from "vitest";

import { POST as assistantPOST } from "@/app/api/assistant/search/route";
import { POST as dailyEnginePOST } from "@/app/api/ai/daily-engine/route";
import { POST as garmentProcessPOST } from "@/app/api/ai/garment-process/route";
import { POST as garmentSplitPOST } from "@/app/api/ai/garment-split/route";
import { GET as garmentsGET, POST as garmentsPOST } from "@/app/api/garments/route";
import { GET as interactionsGET } from "@/app/api/interactions/route";
import { GET as profileGET, PUT as profilePUT } from "@/app/api/profile/route";
import { GET as recommendationsGET } from "@/app/api/recommendations/route";

describe("API route validation and fallback behavior", () => {
  it("returns wardrobe data with the expected garment shape", async () => {
    const response = await garmentsGET();
    const payload = (await response.json()) as Array<{
      id: string;
      name: string;
      category: string;
      color: string;
    }>;

    expect(response.status).toBe(200);
    expect(Array.isArray(payload)).toBe(true);
    expect(payload.length).toBeGreaterThan(0);
    expect(payload[0]).toMatchObject({
      id: expect.any(String),
      name: expect.any(String),
      category: expect.any(String),
      color: expect.any(String)
    });
  });

  it("rejects incomplete manual daily-engine payloads", async () => {
    const response = await dailyEnginePOST(
      new Request("http://localhost/api/ai/daily-engine", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          city: "Shanghai",
          occasion: "COMMUTE",
          useLiveWeather: false
        })
      })
    );

    const payload = (await response.json()) as {
      error: string;
      issues: { fieldErrors?: Record<string, string[]> };
    };

    expect(response.status).toBe(400);
    expect(payload.error).toBe("Invalid daily engine payload");
    expect(payload.issues.fieldErrors?.temperatureC?.length).toBeGreaterThan(0);
    expect(payload.issues.fieldErrors?.raining?.length).toBeGreaterThan(0);
  });

  it("rejects invalid garment creation payloads", async () => {
    const response = await garmentsPOST(
      new Request("http://localhost/api/garments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          garments: [
            {
              name: "Broken Garment",
              category: "TOP",
              pattern: "SOLID",
              season: "SPRING",
              color: "Green",
              colorHex: "#4a8c5c",
              warmth: 9
            }
          ]
        })
      })
    );

    const payload = (await response.json()) as { error: string };
    expect(response.status).toBe(400);
    expect(payload.error).toBe("Invalid payload");
  });

  it("rejects assistant requests without a query", async () => {
    const response = await assistantPOST(
      new Request("http://localhost/api/assistant/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          query: ""
        })
      })
    );

    const payload = (await response.json()) as { error: string };
    expect(response.status).toBe(400);
    expect(payload.error).toBe("Query is required");
  });

  it("returns recommendation data even when the occasion query is invalid", async () => {
    const response = await recommendationsGET(
      new Request("http://localhost/api/recommendations?occasion=not-real")
    );
    const payload = (await response.json()) as Array<{
      title: string;
      score: number;
      garments: unknown[];
    }>;

    expect(response.status).toBe(200);
    expect(Array.isArray(payload)).toBe(true);
    expect(payload.length).toBeGreaterThan(0);
    expect(payload[0]).toMatchObject({
      title: expect.any(String),
      score: expect.any(Number),
      garments: expect.any(Array)
    });
  });

  it("returns the current profile in the expected shape", async () => {
    const response = await profileGET();
    const payload = (await response.json()) as {
      id: string;
      name: string;
      city: string | null;
      styleKeywords: string[];
    };

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      id: expect.any(String),
      name: expect.any(String),
      styleKeywords: expect.any(Array)
    });
  });

  it("rejects invalid profile updates", async () => {
    const response = await profilePUT(
      new Request("http://localhost/api/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          name: "",
          city: "Shanghai",
          styleKeywords: []
        })
      })
    );

    const payload = (await response.json()) as { error: string };
    expect(response.status).toBe(400);
    expect(payload.error).toBe("Invalid profile payload");
  });

  it("returns interaction state in the expected shape", async () => {
    const response = await interactionsGET();
    const payload = (await response.json()) as {
      likedOutfitIds: string[];
      dislikedOutfitIds: string[];
      savedOutfitIds: string[];
      sharedOutfitIds: string[];
      wornTodayOutfitIds: string[];
    };

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      likedOutfitIds: expect.any(Array),
      dislikedOutfitIds: expect.any(Array),
      savedOutfitIds: expect.any(Array),
      sharedOutfitIds: expect.any(Array),
      wornTodayOutfitIds: expect.any(Array)
    });
  });

  it("returns heuristic garment split output when Qwen segmentation is unavailable", async () => {
    const previous = process.env.DASHSCOPE_API_KEY;
    delete process.env.DASHSCOPE_API_KEY;

    try {
      const response = await garmentSplitPOST(
        new Request("http://localhost/api/ai/garment-split", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            imageUrl: "data:image/png;base64,stub"
          })
        })
      );

      const payload = (await response.json()) as {
        source: string;
        segments: Array<{ id: string; category: string }>;
      };

      expect(response.status).toBe(200);
      expect(payload.source).toBe("heuristic");
      expect(payload.segments).toHaveLength(2);
      expect(payload.segments[0]?.category).toBe("TOP");
      expect(payload.segments[1]?.category).toBe("BOTTOM");
    } finally {
      if (previous) {
        process.env.DASHSCOPE_API_KEY = previous;
      }
    }
  });

  it("returns garment processing metadata in English when remote vision is unavailable", async () => {
    const previousDashscope = process.env.DASHSCOPE_API_KEY;
    const previousOpenAI = process.env.OPENAI_API_KEY;
    delete process.env.DASHSCOPE_API_KEY;
    delete process.env.OPENAI_API_KEY;

    try {
      const response = await garmentProcessPOST(
        new Request("http://localhost/api/ai/garment-process", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            imageUrl: "data:image/png;base64,stub",
            hint: "green knit sweater for autumn"
          })
        })
      );

      const payload = (await response.json()) as {
        provider?: string;
        metadata: { name: string; category: string; color: string };
      };

      expect(response.status).toBe(200);
      expect(payload.provider).toBe("heuristic");
      expect(payload.metadata.name).not.toMatch(/[\u4e00-\u9fff]/);
      expect(payload.metadata.category).toBe("TOP");
      expect(payload.metadata.color).toBe("Green");
    } finally {
      if (previousDashscope) {
        process.env.DASHSCOPE_API_KEY = previousDashscope;
      }
      if (previousOpenAI) {
        process.env.OPENAI_API_KEY = previousOpenAI;
      }
    }
  });
});
