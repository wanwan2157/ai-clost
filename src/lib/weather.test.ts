import { afterEach, describe, expect, it, vi } from "vitest";

import { resolveDailyWeather } from "./weather";

describe("weather resolution", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns manual weather when live weather is disabled", async () => {
    const result = await resolveDailyWeather({
      city: "Shanghai",
      useLiveWeather: false,
      temperatureC: 23,
      raining: true
    });

    expect(result.city).toBe("Shanghai");
    expect(result.temperatureC).toBe(23);
    expect(result.raining).toBe(true);
    expect(result.source).toBe("manual");
  });

  it("falls back to baseline weather when live lookup fails", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("network down"));

    const result = await resolveDailyWeather({
      city: "Shanghai",
      useLiveWeather: true
    });

    expect(result.city).toBe("Shanghai");
    expect(result.temperatureC).toBe(18);
    expect(result.raining).toBe(false);
    expect(result.source).toBe("fallback");
    expect(result.notes.join(" ")).toContain("fallback");
  });
});
