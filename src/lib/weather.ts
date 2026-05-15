import type { DailyWeatherSource } from "@/lib/types";

type ResolveDailyWeatherInput = {
  city: string;
  useLiveWeather: boolean;
  temperatureC?: number;
  raining?: boolean;
};

type GeocodingResponse = {
  results?: Array<{
    name: string;
    country?: string;
    admin1?: string;
    latitude: number;
    longitude: number;
  }>;
};

type ForecastResponse = {
  timezone?: string;
  current?: {
    temperature_2m?: number;
    precipitation?: number;
    rain?: number;
    showers?: number;
    snowfall?: number;
    weather_code?: number;
    time?: string;
  };
};

export type ResolvedDailyWeather = {
  city: string;
  temperatureC: number;
  raining: boolean;
  source: DailyWeatherSource;
  provider?: string;
  timezone?: string;
  fetchedAt?: string;
  notes: string[];
};

const FALLBACK_TEMPERATURE_C = 18;
const WET_WEATHER_CODES = new Set([
  51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86,
  95, 96, 99
]);

function roundTemperature(value: number) {
  return Math.round(value * 10) / 10;
}

function buildResolvedCity(result: NonNullable<GeocodingResponse["results"]>[number]) {
  return [result.name, result.admin1, result.country].filter(Boolean).join(", ");
}

function inferRaining(current: NonNullable<ForecastResponse["current"]>) {
  return Boolean(
    (current.precipitation ?? 0) > 0 ||
      (current.rain ?? 0) > 0 ||
      (current.showers ?? 0) > 0 ||
      (current.snowfall ?? 0) > 0 ||
      WET_WEATHER_CODES.has(current.weather_code ?? -1)
  );
}

async function fetchJson<T>(url: URL) {
  const response = await fetch(url, {
    cache: "no-store",
    headers: {
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return (await response.json()) as T;
}

async function fetchLiveWeather(city: string) {
  const geocodingUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
  geocodingUrl.searchParams.set("name", city);
  geocodingUrl.searchParams.set("count", "1");
  geocodingUrl.searchParams.set("language", "en");
  geocodingUrl.searchParams.set("format", "json");

  const geocoding = await fetchJson<GeocodingResponse>(geocodingUrl);
  const match = geocoding.results?.[0];

  if (!match) {
    throw new Error("City could not be resolved.");
  }

  const forecastUrl = new URL("https://api.open-meteo.com/v1/forecast");
  forecastUrl.searchParams.set("latitude", String(match.latitude));
  forecastUrl.searchParams.set("longitude", String(match.longitude));
  forecastUrl.searchParams.set(
    "current",
    "temperature_2m,precipitation,rain,showers,snowfall,weather_code"
  );
  forecastUrl.searchParams.set("timezone", "auto");
  forecastUrl.searchParams.set("forecast_days", "1");

  const forecast = await fetchJson<ForecastResponse>(forecastUrl);
  const current = forecast.current;

  if (typeof current?.temperature_2m !== "number") {
    throw new Error("The weather response did not include a usable temperature.");
  }

  return {
    city: buildResolvedCity(match),
    temperatureC: roundTemperature(current.temperature_2m),
    raining: inferRaining(current),
    timezone: forecast.timezone,
    fetchedAt: current.time
  };
}

export async function resolveDailyWeather(
  input: ResolveDailyWeatherInput
): Promise<ResolvedDailyWeather> {
  if (!input.useLiveWeather) {
    if (typeof input.temperatureC !== "number" || typeof input.raining !== "boolean") {
      throw new Error("Manual mode requires both temperature and rain inputs.");
    }

    return {
      city: input.city,
      temperatureC: input.temperatureC,
      raining: input.raining,
      source: "manual",
      notes: ["Using manually entered weather."]
    };
  }

  try {
    const liveWeather = await fetchLiveWeather(input.city);
    const notes = ["Live weather is provided by Open-Meteo."];
    const hasTemperatureOverride = typeof input.temperatureC === "number";
    const hasRainOverride = typeof input.raining === "boolean";

    if (hasTemperatureOverride) {
      notes.push(`Temperature manually overridden to ${input.temperatureC}°C.`);
    }

    if (hasRainOverride) {
      notes.push(
        input.raining
          ? "Rain status manually overridden to rainy."
          : "Rain status manually overridden to dry."
      );
    }

    return {
      city: liveWeather.city,
      temperatureC: hasTemperatureOverride ? input.temperatureC! : liveWeather.temperatureC,
      raining: hasRainOverride ? input.raining! : liveWeather.raining,
      source: hasTemperatureOverride || hasRainOverride ? "hybrid" : "live",
      provider: "Open-Meteo",
      timezone: liveWeather.timezone,
      fetchedAt: liveWeather.fetchedAt,
      notes
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown error";

    if (typeof input.temperatureC === "number" && typeof input.raining === "boolean") {
      return {
        city: input.city,
        temperatureC: input.temperatureC,
        raining: input.raining,
        source: "manual",
        notes: [`Live weather failed, so the system used manual weather instead: ${reason}`]
      };
    }

    return {
      city: input.city,
      temperatureC: FALLBACK_TEMPERATURE_C,
      raining: false,
      source: "fallback",
      notes: [
        `Live weather failed, so the system used a fallback baseline: ${reason}`,
        `Fallback values are ${FALLBACK_TEMPERATURE_C}°C and dry conditions.`
      ]
    };
  }
}
