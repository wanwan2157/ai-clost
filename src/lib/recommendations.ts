import type { Occasion } from "@/lib/domain";
import type {
  GarmentCardData,
  InteractionState,
  OutfitRecommendation
} from "@/lib/types";
import { daysSince } from "@/lib/utils";

export type RecommendationProfile = {
  priorityIds?: string[];
  styleKeywords?: string[];
  interactionState?: InteractionState;
};

const zhToEnKeyword: Record<string, string> = {
  "\u6781\u7b80": "minimalist",
  "\u7b80\u7ea6": "minimal",
  "\u4f11\u95f2": "casual",
  "\u901a\u52e4": "commute",
  "\u6b63\u5f0f": "formal",
  "\u8f7b\u6b63\u5f0f": "smart casual",
  "\u534a\u6b63\u5f0f": "semi-formal",
  "\u6d6a\u6f2b": "romantic",
  "\u8fd0\u52a8": "sport",
  "\u590d\u53e4": "vintage",
  "\u8857\u5934": "streetwear",
  "\u6e05\u65b0": "fresh",
  "\u6210\u719f": "mature",
  "\u77e5\u6027": "elegant",
  "\u53ef\u7231": "cute",
  "\u4f18\u96c5": "graceful",
  "\u65f6\u5c1a": "trendy",
  "\u7ecf\u5178": "classic",
  "\u4e2d\u6027": "unisex",
  "\u5c42\u6b21": "layered",
  "\u6e29\u67d4": "soft",
  "\u5e72\u7ec3": "sharp",
  "\u6587\u827a": "artsy",
  "\u7b80\u6d01": "clean",
  "\u6c14\u8d28": "refined",
  "\u4f4e\u8c03": "understated",
  "\u9ad8\u7ea7": "premium",
  "\u767d\u642d": "versatile"
};

function normalizeKeywordToEnglish(keyword: string): string {
  return zhToEnKeyword[keyword] ?? keyword;
}

const neutralColors = new Set(["Black", "White", "Cream", "Sand", "Charcoal", "Navy"]);

const categoryLabel = {
  TOP: "top",
  BOTTOM: "bottom",
  OUTERWEAR: "layer",
  DRESS: "dress",
  SHOES: "shoes",
  ACCESSORY: "accent"
} as const;

const garmentDisplayOrder = {
  DRESS: 0,
  TOP: 1,
  BOTTOM: 2,
  OUTERWEAR: 3,
  SHOES: 4,
  ACCESSORY: 5
} as const;

const occasionProfile = {
  COMMUTE: {
    base: 88,
    notes: [
      "Keep the shoulder line clean and the upper body brighter if this is for a meeting.",
      "If you want it sharper, switch to the more formal shoe in your closet.",
      "This is a strong low-risk option when you need to look put together fast."
    ],
    preferredTags: ["commute", "tailored", "polished"]
  },
  DATE: {
    base: 86,
    notes: [
      "A small accessory near the face will make the whole look feel more complete.",
      "If the temperature drops later, add a lighter outer layer instead of changing the whole set.",
      "This look works best when the upper half stays visually clear."
    ],
    preferredTags: ["date", "soft", "evening"]
  },
  WEEKEND: {
    base: 84,
    notes: [
      "If you want more shape, add one stronger outer layer instead of changing the base pieces.",
      "This is a good place to bring back a dormant item without making the outfit unstable.",
      "The palette is relaxed, so one accessory can carry the personality."
    ],
    preferredTags: ["weekend", "comfortable", "casual"]
  },
  PARTY: {
    base: 85,
    notes: [
      "Keep one visual focal point instead of making every item compete at once.",
      "If you need more punch, swap the accessory before changing the whole base outfit.",
      "This one benefits from cleaner shoes and stronger outer-layer structure."
    ],
    preferredTags: ["party", "contrast", "statement"]
  },
  TRAVEL: {
    base: 83,
    notes: [
      "Choose the shoe that can walk longer before changing the core palette.",
      "This look works best when the outer layer can come off without breaking the outfit.",
      "It is a strong travel fallback because the base pieces repeat well."
    ],
    preferredTags: ["travel", "easy-care", "repeatable"]
  },
  SPORT: {
    base: 78,
    notes: [
      "For active use, comfort and movement range matter more than extra layers.",
      "Keep the palette simple so the whole look stays light and practical.",
      "This is one of the easier options to wear repeatedly without much friction."
    ],
    preferredTags: ["sport", "movement", "comfortable"]
  },
  EVERYDAY: {
    base: 80,
    notes: [
      "If you want more personality, change one accent piece instead of the whole set.",
      "The palette is balanced enough to work across several casual settings.",
      "This is a strong quick choice when you do not want to overthink the decision."
    ],
    preferredTags: ["daily", "balanced", "repeatable"]
  }
} satisfies Record<
  Occasion,
  {
    base: number;
    notes: string[];
    preferredTags: string[];
  }
>;

function isNeutral(color: string) {
  return neutralColors.has(color);
}

function sanitizeName(name: string) {
  const trimmed = name.trim();

  if (!trimmed) {
    return null;
  }

  if (/^\d[\d_-]+$/.test(trimmed) || /^img[_-]?\d+/i.test(trimmed)) {
    return null;
  }

  return trimmed;
}

function dedupeText(items: string[]) {
  return [...new Set(items.filter(Boolean))];
}

function containsCJK(text: string) {
  return /[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/.test(text);
}

function garmentDisplayName(garment: GarmentCardData) {
  const sanitized = sanitizeName(garment.name);
  if (!sanitized || containsCJK(sanitized)) {
    return `${garment.color} ${categoryLabel[garment.category]}`;
  }
  return sanitized;
}

function paletteLabel(garments: GarmentCardData[]) {
  return [...new Set(garments.map((item) => item.color))];
}

function buildReasons(garments: GarmentCardData[], occasion: Occasion) {
  const palette = paletteLabel(garments);
  const dormant = garments
    .filter((item) => daysSince(item.lastWornAt) > 35)
    .map((item) => garmentDisplayName(item));
  const profile = occasionProfile[occasion];
  const reasons = [
    palette.length <= 2
      ? "The palette stays controlled, so the outfit reads clean at a glance."
      : "The color mix adds contrast without turning noisy."
  ];

  if (dormant[0]) {
    reasons.push(`It also brings ${dormant[0]} back into rotation.`);
  }

  if (
    garments.some((item) =>
      item.tags.some((tag) => profile.preferredTags.includes(tag.toLowerCase()))
    )
  ) {
    reasons.push("Several garment tags already align with the target occasion.");
  }

  if (garments.length >= 5) {
    reasons.push("This is a full look with enough finishing pieces to feel complete.");
  } else if (garments.length <= 3) {
    reasons.push("The outfit stays light and easy to wear because it uses fewer moving parts.");
  }

  return dedupeText(reasons).slice(0, 4);
}

function comboScore(garments: GarmentCardData[], occasion: Occasion, priorityIds: string[]) {
  const profile = occasionProfile[occasion];
  const palette = paletteLabel(garments);
  const dormantBoost =
    garments.reduce((total, garment) => total + Math.min(daysSince(garment.lastWornAt), 60), 0) /
    20;
  const priorityBoost = garments.some((item) => priorityIds.includes(item.id)) ? 4 : 0;
  const neutralBoost = palette.some((color) => isNeutral(color)) ? 3 : 0;
  const harmonyBoost = palette.length <= 3 ? 4 : 1;
  const tagBoost = garments.some((garment) =>
    garment.tags.some((tag) => profile.preferredTags.includes(tag.toLowerCase()))
  )
    ? 5
    : 0;

  return Math.min(
    100,
    Math.round(profile.base + dormantBoost + priorityBoost + neutralBoost + harmonyBoost + tagBoost)
  );
}

function outfitFingerprint(outfit: OutfitRecommendation) {
  return outfit.garments
    .map((garment) => garment.id)
    .sort()
    .join("|");
}

function outfitHaystack(outfit: OutfitRecommendation) {
  return [
    outfit.title,
    outfit.summary,
    outfit.stylistNote,
    outfit.tags.join(" "),
    ...outfit.garments.flatMap((garment) => [
      garment.name,
      garment.color,
      garment.category,
      garment.brand ?? "",
      garment.notes ?? "",
      garment.material ?? "",
      garment.tags.join(" ")
    ])
  ]
    .join(" ")
    .toLowerCase();
}

function buildTitle(garments: GarmentCardData[]) {
  const dress = garments.find((item) => item.category === "DRESS");

  if (dress) {
    return garmentDisplayName(dress);
  }

  const topLike = garments.find(
    (item) => item.category === "TOP" || item.category === "OUTERWEAR"
  );
  const bottom = garments.find((item) => item.category === "BOTTOM");

  if (topLike && bottom) {
    return `${garmentDisplayName(topLike)} + ${garmentDisplayName(bottom)}`;
  }

  return garmentDisplayName(garments[0]!);
}

function buildSummary(garments: GarmentCardData[], occasion: Occasion) {
  const palette = paletteLabel(garments);
  const anchorPieces = garments
    .filter((item) => item.category !== "ACCESSORY")
    .slice(0, 2)
    .map((item) => garmentDisplayName(item));
  const pieceCount = `${garments.length}-piece`;
  const occasionTag = occasion === "EVERYDAY" ? "daily" : occasion.toLowerCase();

  return `${pieceCount} ${occasionTag} look built around ${anchorPieces.join(" and ")}.${palette.length <= 2 ? " The palette stays tight and easy to wear." : " The palette adds a little more contrast."}`;
}

function buildStylistNote(garments: GarmentCardData[], occasion: Occasion, index: number) {
  const profile = occasionProfile[occasion];
  const line = profile.notes[index % profile.notes.length] ?? profile.notes[0];
  const dormantGarment = garments.find((item) => daysSince(item.lastWornAt) > 45);

  if (dormantGarment) {
    return `${line} It also helps ${garmentDisplayName(dormantGarment)} return without feeling forced.`;
  }

  return line;
}

function rankByUse(garments: GarmentCardData[]) {
  return [...garments].sort((left, right) => {
    const leftDormant = daysSince(left.lastWornAt);
    const rightDormant = daysSince(right.lastWornAt);
    return rightDormant - leftDormant || left.wearCount - right.wearCount;
  });
}

function sortOutfitGarments(garments: GarmentCardData[]) {
  return [...garments].sort((left, right) => {
    const orderDiff =
      garmentDisplayOrder[left.category] - garmentDisplayOrder[right.category];

    if (orderDiff !== 0) {
      return orderDiff;
    }

    return left.name.localeCompare(right.name);
  });
}

function pickOuterwear(
  outerwear: GarmentCardData[],
  comboIndex: number,
  anchorColors: string[]
) {
  if (!outerwear.length) {
    return undefined;
  }

  const ranked = [...outerwear].sort((left, right) => {
    const leftMatch = anchorColors.includes(left.color) ? 1 : 0;
    const rightMatch = anchorColors.includes(right.color) ? 1 : 0;
    return rightMatch - leftMatch || daysSince(right.lastWornAt) - daysSince(left.lastWornAt);
  });

  return ranked[comboIndex % ranked.length];
}

function pickShoes(shoes: GarmentCardData[], comboIndex: number, anchorColors: string[]) {
  if (!shoes.length) {
    return undefined;
  }

  const ranked = [...shoes].sort((left, right) => {
    const leftMatch = Number(anchorColors.includes(left.color)) + Number(isNeutral(left.color));
    const rightMatch = Number(anchorColors.includes(right.color)) + Number(isNeutral(right.color));
    return rightMatch - leftMatch || left.wearCount - right.wearCount;
  });

  return ranked[comboIndex % ranked.length];
}

function pickAccessory(
  accessories: GarmentCardData[],
  comboIndex: number,
  anchorColors: string[]
) {
  if (!accessories.length) {
    return undefined;
  }

  const ranked = [...accessories].sort((left, right) => {
    const leftMatch = Number(anchorColors.includes(left.color));
    const rightMatch = Number(anchorColors.includes(right.color));
    return rightMatch - leftMatch || left.wearCount - right.wearCount;
  });

  return ranked[comboIndex % ranked.length];
}

function shouldIncludeOuterwear(occasion: Occasion, comboIndex: number) {
  if (occasion === "COMMUTE" || occasion === "TRAVEL" || occasion === "PARTY") {
    return true;
  }

  return comboIndex % 2 === 0;
}

function shouldIncludeAccessory(occasion: Occasion, comboIndex: number) {
  if (occasion === "DATE" || occasion === "PARTY") {
    return true;
  }

  return comboIndex % 3 === 0;
}

function assembleOutfit(input: {
  baseGarments: GarmentCardData[];
  outerwear?: GarmentCardData;
  shoes?: GarmentCardData;
  accessory?: GarmentCardData;
  occasion: Occasion;
  comboIndex: number;
}) {
  const combo: GarmentCardData[] = [...input.baseGarments];

  if (input.outerwear && shouldIncludeOuterwear(input.occasion, input.comboIndex)) {
    combo.push(input.outerwear);
  }

  if (input.shoes) {
    combo.push(input.shoes);
  }

  if (input.accessory && shouldIncludeAccessory(input.occasion, input.comboIndex)) {
    combo.push(input.accessory);
  }

  // Deduplicate by id, then enforce at most one garment per category
  // (prevents outfits with multiple coats / multiple tops / etc).
  const byId = combo.filter(
    (garment, index, garments) =>
      garments.findIndex((item) => item.id === garment.id) === index
  );

  const seenCategories = new Set<string>();
  const uniqueByCategory = byId.filter((garment) => {
    if (seenCategories.has(garment.category)) {
      return false;
    }
    seenCategories.add(garment.category);
    return true;
  });

  return sortOutfitGarments(uniqueByCategory);
}

function hasCoherentBase(garments: GarmentCardData[]) {
  const hasDress = garments.some((item) => item.category === "DRESS");
  if (hasDress) return true;
  const hasTop = garments.some((item) => item.category === "TOP");
  const hasBottom = garments.some((item) => item.category === "BOTTOM");
  return hasTop && hasBottom;
}

export function dedupeRecommendationList(outfits: OutfitRecommendation[]) {
  const seen = new Set<string>();

  return outfits.filter((outfit) => {
    const key = outfitFingerprint(outfit);

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

export function rerankOutfitRecommendations(
  outfits: OutfitRecommendation[],
  profile: RecommendationProfile = {}
) {
  const likedIds = new Set(profile.interactionState?.likedOutfitIds ?? []);
  const dislikedIds = new Set(profile.interactionState?.dislikedOutfitIds ?? []);
  const savedIds = new Set(profile.interactionState?.savedOutfitIds ?? []);
  const sharedIds = new Set(profile.interactionState?.sharedOutfitIds ?? []);
  const styleKeywords = dedupeText((profile.styleKeywords ?? []).map((item) => normalizeKeywordToEnglish(item).toLowerCase()));

  return outfits
    .map((outfit) => {
      let score = outfit.score;
      const reasons = [...outfit.reasons];
      const tags = [...outfit.tags];

      if (savedIds.has(outfit.id)) {
        score += 8;
        reasons.unshift("You saved a similar direction before, so it is prioritized here.");
        tags.push("saved preference");
      }

      if (likedIds.has(outfit.id)) {
        score += 6;
        reasons.unshift("You liked a similar direction before, so related combinations rank higher.");
        tags.push("liked preference");
      }

      if (dislikedIds.has(outfit.id)) {
        score -= 18;
        reasons.unshift("A similar look was disliked before, so it is pushed down.");
        tags.push("downranked");
      }

      if (sharedIds.has(outfit.id)) {
        score += 3;
        tags.push("shared");
      }

      if (styleKeywords.length) {
        const haystack = outfitHaystack(outfit);
        const matchedKeywords = styleKeywords.filter((keyword) => haystack.includes(keyword));

        if (matchedKeywords.length) {
          score += Math.min(6, matchedKeywords.length * 2);
          reasons.push(
            `It is also closer to your style keywords: ${matchedKeywords.slice(0, 2).join(", ")}.`
          );
          tags.push("personalized");
        }
      }

      return {
        ...outfit,
        score: Math.max(1, Math.min(100, score)),
        reasons: dedupeText(reasons).slice(0, 4),
        tags: dedupeText(tags)
      };
    })
    .sort((left, right) => right.score - left.score || left.title.localeCompare(right.title));
}

export function buildOutfitRecommendations(
  garments: GarmentCardData[],
  occasion: Occasion,
  limit = 4,
  profile: RecommendationProfile = {}
) {
  const priorityIds = profile.priorityIds ?? [];
  const tops = rankByUse(garments.filter((item) => item.category === "TOP")).slice(0, 6);
  const bottoms = rankByUse(garments.filter((item) => item.category === "BOTTOM")).slice(0, 6);
  const dresses = rankByUse(garments.filter((item) => item.category === "DRESS")).slice(0, 4);
  const outerwear = rankByUse(garments.filter((item) => item.category === "OUTERWEAR")).slice(0, 4);
  const shoes = rankByUse(garments.filter((item) => item.category === "SHOES")).slice(0, 4);
  const accessories = rankByUse(garments.filter((item) => item.category === "ACCESSORY")).slice(0, 4);

  const outfitDrafts: OutfitRecommendation[] = [];
  let comboIndex = 0;

  for (const top of tops) {
    for (const bottom of bottoms) {
      const anchorColors = dedupeText([top.color, bottom.color]);
      const combo = assembleOutfit({
        baseGarments: [top, bottom],
        outerwear: pickOuterwear(outerwear, comboIndex, anchorColors),
        shoes: pickShoes(shoes, comboIndex, anchorColors),
        accessory: pickAccessory(accessories, comboIndex, anchorColors),
        occasion,
        comboIndex
      });

      outfitDrafts.push({
        id: `generated-${top.id}-${bottom.id}-${comboIndex}`,
        title: buildTitle(combo),
        occasion,
        score: comboScore(combo, occasion, priorityIds),
        summary: buildSummary(combo, occasion),
        stylistNote: buildStylistNote(combo, occasion, comboIndex),
        garments: combo,
        reasons: buildReasons(combo, occasion),
        tags: dedupeText([
          "AI generated",
          `${combo.length} pieces`,
          paletteLabel(combo).length <= 2 ? "clean palette" : "contrast",
          combo.some((item) => daysSince(item.lastWornAt) > 45) ? "rotation pick" : ""
        ]),
        aiSource: "rule"
      });

      comboIndex += 1;
    }
  }

  for (const dress of dresses) {
    const combo = assembleOutfit({
      baseGarments: [dress],
      outerwear: pickOuterwear(outerwear, comboIndex, [dress.color]),
      shoes: pickShoes(shoes, comboIndex, [dress.color]),
      accessory: pickAccessory(accessories, comboIndex, [dress.color]),
      occasion,
      comboIndex
    });

    outfitDrafts.push({
      id: `generated-${dress.id}-${comboIndex}`,
      title: buildTitle(combo),
      occasion,
      score: comboScore(combo, occasion, priorityIds) + 1,
      summary: buildSummary(combo, occasion),
      stylistNote: buildStylistNote(combo, occasion, comboIndex),
      garments: combo,
      reasons: buildReasons(combo, occasion),
      tags: dedupeText(["AI generated", `${combo.length} pieces`, "one-step look"]),
      aiSource: "rule"
    });

    comboIndex += 1;
  }

  const coherent = outfitDrafts.filter((outfit) => hasCoherentBase(outfit.garments));
  return rerankOutfitRecommendations(dedupeRecommendationList(coherent), profile).slice(0, limit);
}
