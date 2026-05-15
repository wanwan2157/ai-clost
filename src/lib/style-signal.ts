import { colorOptions } from "@/lib/content";
import type { StyleSignal } from "@/lib/types";

type JuheAlmanacResponse = {
  error_code?: number;
  reason?: string;
  result?: {
    yi?: string;
    ji?: string;
    wuxing?: string;
  };
};

type FiveElement = "WOOD" | "FIRE" | "EARTH" | "METAL" | "WATER";

const elementLabels: Record<FiveElement, string> = {
  WOOD: "wood",
  FIRE: "fire",
  EARTH: "earth",
  METAL: "metal",
  WATER: "water"
};

const primaryColorByElement: Record<FiveElement, string> = {
  WOOD: "Sage",
  FIRE: "Rose",
  EARTH: "Sand",
  METAL: "Silver",
  WATER: "Blue"
};

const secondaryColorByElement: Record<FiveElement, string> = {
  WOOD: "Cream",
  FIRE: "Cream",
  EARTH: "Cream",
  METAL: "White",
  WATER: "Navy"
};

const generatingElement: Record<FiveElement, FiveElement> = {
  WOOD: "WATER",
  FIRE: "WOOD",
  EARTH: "FIRE",
  METAL: "EARTH",
  WATER: "METAL"
};

const controllingElement: Record<FiveElement, FiveElement> = {
  WOOD: "METAL",
  FIRE: "WATER",
  EARTH: "WOOD",
  METAL: "FIRE",
  WATER: "EARTH"
};

function dedupePalette(colors: string[]) {
  return [...new Set(colors.filter(Boolean))];
}

function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function dayOfYear(date: Date) {
  const start = new Date(Date.UTC(date.getUTCFullYear(), 0, 0));
  const diff = date.getTime() - start.getTime();
  return Math.floor(diff / 86400000);
}

function inferElementFromText(value?: string | null): FiveElement | null {
  if (!value) {
    return null;
  }

  if (/wood|\u6728/i.test(value)) {
    return "WOOD";
  }
  if (/fire|\u706b/i.test(value)) {
    return "FIRE";
  }
  if (/earth|\u571f/i.test(value)) {
    return "EARTH";
  }
  if (/metal|\u91d1/i.test(value)) {
    return "METAL";
  }
  if (/water|\u6c34/i.test(value)) {
    return "WATER";
  }

  return null;
}

function deriveElementFromDate(date: Date): FiveElement {
  const cycle: FiveElement[] = ["WOOD", "FIRE", "EARTH", "METAL", "WATER"];
  return cycle[dayOfYear(date) % cycle.length]!;
}

function buildPalette(element: FiveElement) {
  const supportive = generatingElement[element];
  const avoiding = controllingElement[element];

  return {
    palette: dedupePalette([
      primaryColorByElement[element],
      secondaryColorByElement[element],
      primaryColorByElement[supportive]
    ]),
    avoidPalette: dedupePalette([
      primaryColorByElement[avoiding],
      secondaryColorByElement[avoiding]
    ])
  };
}

function colorLabel(value: string) {
  return colorOptions.find((item) => item.value === value)?.en ?? value;
}

function buildSignal(options: {
  date: Date;
  element: FiveElement;
  source: StyleSignal["source"];
  basis: string;
  notes: string[];
}): StyleSignal {
  const { palette, avoidPalette } = buildPalette(options.element);
  const luckyColor = palette[0] ?? "Blue";
  const avoidColor = avoidPalette[0] ?? "Black";

  return {
    date: dayKey(options.date),
    luckyColor,
    avoidColor,
    palette,
    avoidPalette,
    basis: options.basis,
    source: options.source,
    summary: `Today leans toward a ${elementLabels[options.element]} signal. Favor ${colorLabel(luckyColor)} and use less ${colorLabel(avoidColor)}.`,
    notes: options.notes
  };
}

async function fetchJuheSignal(date: Date) {
  const key = process.env.JUHE_ALMANAC_API_KEY;

  if (!key) {
    return null;
  }

  const url = new URL("https://v.juhe.cn/laohuangli/d");
  url.searchParams.set("date", dayKey(date));
  url.searchParams.set("key", key);

  const response = await fetch(url, {
    cache: "no-store",
    headers: {
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const payload = (await response.json()) as JuheAlmanacResponse;

  if (payload.error_code && payload.error_code !== 0) {
    throw new Error(payload.reason || `JUHE ${payload.error_code}`);
  }

  const result = payload.result;
  const element = inferElementFromText(result?.wuxing);

  if (!element) {
    throw new Error("JUHE result does not include a recognizable five-element signal.");
  }

  return buildSignal({
    date,
    element,
    source: "juhe",
    basis: `Derived from JUHE almanac ${elementLabels[element]} element`,
    notes: [`Almanac basis: ${elementLabels[element]} element`]
  });
}

export async function resolveStyleSignal(date = new Date()): Promise<StyleSignal> {
  try {
    const signal = await fetchJuheSignal(date);

    if (signal) {
      return signal;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    const fallbackElement = deriveElementFromDate(date);

    return buildSignal({
      date,
      element: fallbackElement,
      source: "derived",
      basis:
        "Fell back to the local five-element rotation because the almanac API did not respond cleanly.",
      notes: [`Almanac fallback activated: ${message}`]
    });
  }

  const fallbackElement = deriveElementFromDate(date);

  return buildSignal({
    date,
    element: fallbackElement,
    source: "derived",
    basis: "Using the local five-element rotation because the almanac API key is not configured.",
    notes: ["Configure JUHE_ALMANAC_API_KEY to use live almanac guidance."]
  });
}
