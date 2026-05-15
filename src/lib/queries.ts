import type {
  AssistantIntent,
  GarmentCategory,
  GarmentPattern,
  Occasion,
  Season
} from "@/lib/domain";
import {
  analyzeLiveFrame,
  buildFrameAnalysis,
  type FrameAnalysisContext
} from "@/lib/frame-analysis";
import {
  buildOutfitRecommendations,
  dedupeRecommendationList,
  rerankOutfitRecommendations,
  type RecommendationProfile
} from "@/lib/recommendations";
import {
  buildInteractionState,
  materializeOutfit,
  nextId,
  normalizeGarment,
  readStore,
  writeStore
} from "@/lib/store";
import { resolveStyleSignal } from "@/lib/style-signal";
import type {
  AssistantResponse,
  DashboardData,
  GarmentCardData,
  GarmentDetailData,
  InteractionMutationResult,
  InteractionState,
  InteractionType
} from "@/lib/types";
import {
  enhanceRecommendationsWithAI,
  refineAssistantReplyWithAI
} from "@/lib/ai-stylist";
import { resolveDailyWeather } from "@/lib/weather";
import { daysSince, formatDate } from "@/lib/utils";

function inferOccasion(query: string): Occasion {
  const normalized = query.toLowerCase();

  if (/(interview|office|commute|meeting|work)/.test(normalized)) {
    return "COMMUTE";
  }
  if (/(date|romantic|dinner)/.test(normalized)) {
    return "DATE";
  }
  if (/(trip|travel|airport)/.test(normalized)) {
    return "TRAVEL";
  }
  if (/(sport|gym|training)/.test(normalized)) {
    return "SPORT";
  }
  if (/(party|event|club)/.test(normalized)) {
    return "PARTY";
  }
  if (/(weekend|museum|casual)/.test(normalized)) {
    return "WEEKEND";
  }

  return "EVERYDAY";
}

function inferIntent(query: string): AssistantIntent {
  const normalized = query.toLowerCase();

  if (/(catalog|remember|log|save this piece|upload|record)/.test(normalized)) {
    return "log_item";
  }
  if (/(does this work|is this okay|suit|look good)/.test(normalized)) {
    return "style_check";
  }

  return "planning";
}

function occasionLabel(occasion: Occasion) {
  switch (occasion) {
    case "COMMUTE":
      return "commute";
    case "DATE":
      return "date";
    case "WEEKEND":
      return "weekend";
    case "SPORT":
      return "sport";
    case "PARTY":
      return "party";
    case "TRAVEL":
      return "travel";
    default:
      return "everyday";
  }
}

function buildVideoTips(occasion: Occasion, intent: AssistantIntent) {
  const baseTips = [
    "Keep the frame centered on the torso or the full outfit rather than the face.",
    "If you want a garment capture, let the clothing item fill most of the frame.",
    "Natural light or neutral indoor light makes color and fabric recognition more stable."
  ];

  if (intent === "log_item") {
    return [
      "For wardrobe intake, flat-lay photos and straight hanging shots work best.",
      "Use a simple background so the system can focus on garment edges.",
      ...baseTips.slice(1)
    ];
  }

  if (occasion === "COMMUTE") {
    return [
      "Stand straight so shoulder lines, hem length, and shoes remain visible.",
      "For commute or interview checks, include the outer layer and shoes when possible.",
      ...baseTips.slice(1)
    ];
  }

  if (occasion === "DATE") {
    return [
      "For date styling, show the upper piece, lower piece, and shoes in one frame if possible.",
      "A clean background makes color balance easier to judge.",
      ...baseTips.slice(2)
    ];
  }

  return baseTips;
}

function buildFollowUps(occasion: Occasion, intent: AssistantIntent) {
  if (intent === "log_item") {
    return [
      "Save this as a new wardrobe item",
      "Build three looks around this new piece",
      "Is this better for commute or weekend wear?"
    ];
  }

  if (occasion === "COMMUTE") {
    return [
      "How can I make this look more formal?",
      "Which shoes in my wardrobe would sharpen this up?",
      "Can you make this more relaxed without losing polish?"
    ];
  }

  if (occasion === "DATE") {
    return [
      "Give me a softer version of this look",
      "What outer layer should I add if the evening gets cooler?",
      "Is this better for daytime or nighttime?"
    ];
  }

  return [
    "Give me a more different option",
    "Prioritize pieces I have not worn recently",
    "Make this outfit better for photos"
  ];
}

function bestColor(garments: GarmentCardData[]) {
  const counts = new Map<string, number>();

  for (const garment of garments) {
    counts.set(garment.color, (counts.get(garment.color) ?? 0) + garment.wearCount + 1);
  }

  return [...counts.entries()].sort((left, right) => right[1] - left[1])[0]?.[0] ?? "Black";
}

function buildRecommendationProfile(input: {
  styleKeywords: string[];
  interactionState: InteractionState;
  priorityIds?: string[];
}): RecommendationProfile {
  return {
    styleKeywords: input.styleKeywords,
    interactionState: input.interactionState,
    priorityIds: input.priorityIds ?? []
  };
}

function inferFrameMode(query: string, intent: AssistantIntent) {
  const normalized = query.toLowerCase();

  if (intent === "log_item") {
    return "garment" as const;
  }

  if (/(this piece|shirt|top|pants|coat|dress|shoe|bag|accessory)/.test(normalized)) {
    return "garment" as const;
  }

  return "look" as const;
}

function inferPose(query: string): "front" | "casual" | "power" {
  const normalized = query.toLowerCase();

  if (/(interview|office|meeting)/.test(normalized)) {
    return "power";
  }

  if (/(front|straight)/.test(normalized)) {
    return "front";
  }

  return "casual";
}

function garmentHaystack(garment: GarmentCardData) {
  return [
    garment.name,
    garment.color,
    garment.category,
    garment.brand ?? "",
    garment.notes ?? "",
    garment.tags.join(" ")
  ]
    .join(" ")
    .toLowerCase();
}

function dedupeKeywords(keywords: string[]) {
  return [...new Set(keywords.map((item) => item.trim().toLowerCase()).filter(Boolean))];
}

function scoreGarmentMatch(input: {
  garment: GarmentCardData;
  normalizedQuery: string;
  searchableKeywords: string[];
  frameContext?: FrameAnalysisContext;
}) {
  const haystack = garmentHaystack(input.garment);
  let score = 0;

  if (haystack.includes(input.normalizedQuery)) {
    score += 6;
  }

  for (const keyword of input.searchableKeywords) {
    if (haystack.includes(keyword)) {
      score += 1;
    }
  }

  if (input.frameContext?.garmentHint) {
    if (input.garment.category === input.frameContext.garmentHint.category) {
      score += 4;
    }
    if (input.garment.color === input.frameContext.garmentHint.color) {
      score += 3;
    }
    if (input.garment.pattern === input.frameContext.garmentHint.pattern) {
      score += 2;
    }
    if (input.garment.season === input.frameContext.garmentHint.season) {
      score += 1;
    }
  }

  if (input.frameContext?.lookHint) {
    if (input.frameContext.lookHint.visibleCategories.includes(input.garment.category)) {
      score += 2;
    }
    if (input.frameContext.lookHint.dominantColors.includes(input.garment.color)) {
      score += 2;
    }

    if (
      input.frameContext.lookHint.topColor === input.garment.color &&
      ["TOP", "OUTERWEAR", "DRESS"].includes(input.garment.category)
    ) {
      score += 2;
    }

    if (
      input.frameContext.lookHint.bottomColor === input.garment.color &&
      input.garment.category === "BOTTOM"
    ) {
      score += 2;
    }
  }

  return score;
}

export async function getWardrobeData() {
  const store = await readStore();

  return [...store.garments]
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .map(normalizeGarment);
}

export async function getUserProfile() {
  const store = await readStore();
  return store.user;
}

export async function getDashboardData(): Promise<DashboardData> {
  const store = await readStore();
  const garments = store.garments.map(normalizeGarment);
  const interactionState = buildInteractionState(store.interactions);
  const styleSignal = await resolveStyleSignal();
  const weather = await resolveDailyWeather({
    city: store.user.city ?? "Shanghai",
    useLiveWeather: true
  });
  const recommendationProfile = buildRecommendationProfile({
    styleKeywords: store.user.styleKeywords,
    interactionState
  });
  const savedCommuteLooks = store.outfits
    .filter((outfit) => outfit.occasion === "COMMUTE")
    .map((outfit) => materializeOutfit(outfit, garments));
  const baseTodayRecommendations = rerankOutfitRecommendations(
    dedupeRecommendationList([
      ...savedCommuteLooks,
      ...buildOutfitRecommendations(garments, "COMMUTE", 4, recommendationProfile)
    ]),
    recommendationProfile
  ).slice(0, 3);
  const todayRecommendations = await enhanceRecommendationsWithAI({
    occasion: "COMMUTE",
    outfits: baseTodayRecommendations,
    city: store.user.city,
    styleKeywords: store.user.styleKeywords,
    weatherSummary: weather.raining
      ? "Rain is likely today."
      : weather.temperatureC >= 24
        ? "Warm and dry conditions."
        : "Dry conditions with a lighter temperature.",
    mode: "dashboard"
  });
  const spotlight = [...garments]
    .sort((left, right) => daysSince(right.lastWornAt) - daysSince(left.lastWornAt))
    .slice(0, 4);

  return {
    user: store.user,
    stats: {
      totalGarments: garments.length,
      dormantPieces: garments.filter((garment) => daysSince(garment.lastWornAt) > 45).length,
      mostUsedColor: bestColor(garments),
      savedLooks: interactionState.savedOutfitIds.length
    },
    weather: {
      city: weather.city,
      temperatureC: weather.temperatureC,
      summary: weather.raining
        ? "Rain is likely today."
        : weather.temperatureC >= 24
          ? "Warm and dry conditions."
          : "Dry conditions with a lighter temperature.",
      source: weather.source
    },
    styleSignal,
    todayRecommendations,
    spotlight
  };
}

export async function getGarmentDetail(id: string): Promise<GarmentDetailData | null> {
  const store = await readStore();
  const garments = store.garments.map(normalizeGarment);
  const interactionState = buildInteractionState(store.interactions);
  const recommendationProfile = buildRecommendationProfile({
    styleKeywords: store.user.styleKeywords,
    interactionState
  });
  const garment = garments.find((item) => item.id === id);

  if (!garment) {
    return null;
  }

  const savedLooks = store.outfits
    .filter((outfit) => outfit.garmentIds.includes(id))
    .map((outfit) => materializeOutfit(outfit, garments));
  const generatedLooks = buildOutfitRecommendations(
    garments,
    "EVERYDAY",
    6,
    recommendationProfile
  ).filter((outfit) => outfit.garments.some((item) => item.id === id));

  const history = Array.from({ length: Math.min(3, Math.max(garment.wearCount, 1)) }).map(
    (_, index) => ({
      label: index === 0 ? "Last worn" : `Earlier log ${index}`,
      date: formatDate(
        index === 0 && garment.lastWornAt
          ? garment.lastWornAt
          : new Date(Date.now() - (index + 1) * 1000 * 60 * 60 * 24 * 14)
      )
    })
  );

  const relatedLooks = await enhanceRecommendationsWithAI({
    occasion: "EVERYDAY",
    outfits: rerankOutfitRecommendations(
      dedupeRecommendationList([...savedLooks, ...generatedLooks]),
      recommendationProfile
    ).slice(0, 4),
    city: store.user.city,
    styleKeywords: store.user.styleKeywords,
    mode: "detail"
  });

  return {
    garment,
    relatedLooks,
    history
  };
}

export async function getRecommendations(occasion: Occasion) {
  const store = await readStore();
  const garments = store.garments.map(normalizeGarment);
  const interactionState = buildInteractionState(store.interactions);
  const recommendationProfile = buildRecommendationProfile({
    styleKeywords: store.user.styleKeywords,
    interactionState
  });
  const saved = store.outfits
    .filter((outfit) => outfit.occasion === occasion)
    .map((outfit) => materializeOutfit(outfit, garments));

  const recommendations = rerankOutfitRecommendations(
    dedupeRecommendationList([
      ...saved,
      ...buildOutfitRecommendations(garments, occasion, 6, recommendationProfile)
    ]),
    recommendationProfile
  ).slice(0, 6);

  return enhanceRecommendationsWithAI({
    occasion,
    outfits: recommendations,
    city: store.user.city,
    styleKeywords: store.user.styleKeywords,
    mode: "outfits"
  });
}

export async function getInteractionState(): Promise<InteractionState> {
  const store = await readStore();
  return buildInteractionState(store.interactions);
}

export async function recordInteraction(input: {
  type: InteractionType;
  outfitId?: string;
  garmentId?: string;
  garmentIds?: string[];
  toggle?: boolean;
}): Promise<InteractionMutationResult> {
  const store = await readStore();
  const targetId = input.outfitId ?? input.garmentId;

  if (!targetId) {
    throw new Error("A garmentId or outfitId is required.");
  }

  const matchIndex = store.interactions.findIndex(
    (interaction) =>
      interaction.type === input.type &&
      interaction.outfitId === input.outfitId &&
      interaction.garmentId === input.garmentId
  );

  let active = true;

  if (input.type === "WORE") {
    const todayKey = new Date().toISOString().slice(0, 10);
    const existing = store.interactions.find(
      (interaction) =>
        interaction.type === "WORE" &&
        interaction.outfitId === input.outfitId &&
        interaction.createdAt.slice(0, 10) === todayKey
    );

    if (!existing) {
      const wornAt = new Date().toISOString();
      const sourceGarmentIds =
        input.garmentIds?.length
          ? input.garmentIds
          : store.outfits.find((outfit) => outfit.id === input.outfitId)?.garmentIds ?? [];

      for (const garment of store.garments) {
        if (sourceGarmentIds.includes(garment.id) || garment.id === input.garmentId) {
          garment.wearCount += 1;
          garment.lastWornAt = wornAt;
        }
      }

      store.interactions.push({
        id: nextId("interaction"),
        type: input.type,
        outfitId: input.outfitId,
        garmentId: input.garmentId,
        createdAt: wornAt
      });
    }

    await writeStore(store);

    return {
      type: input.type,
      targetId,
      active: true,
      state: buildInteractionState(store.interactions)
    };
  }

  if (input.toggle && matchIndex >= 0) {
    store.interactions.splice(matchIndex, 1);
    active = false;
  } else {
    if (input.outfitId && (input.type === "LIKE" || input.type === "DISLIKE")) {
      store.interactions = store.interactions.filter(
        (interaction) =>
          !(
            interaction.outfitId === input.outfitId &&
            interaction.garmentId === input.garmentId &&
            ((input.type === "LIKE" && interaction.type === "DISLIKE") ||
              (input.type === "DISLIKE" && interaction.type === "LIKE"))
          )
      );
    }

    store.interactions.push({
      id: nextId("interaction"),
      type: input.type,
      outfitId: input.outfitId,
      garmentId: input.garmentId,
      createdAt: new Date().toISOString()
    });
  }

  await writeStore(store);

  return {
    type: input.type,
    targetId,
    active,
    state: buildInteractionState(store.interactions)
  };
}

export async function updateUserProfile(input: {
  name: string;
  city?: string | null;
  styleKeywords: string[];
}) {
  const store = await readStore();

  store.user = {
    ...store.user,
    name: input.name.trim(),
    city: input.city?.trim() ? input.city.trim() : null,
    styleKeywords: input.styleKeywords
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 8)
  };

  await writeStore(store);
  return store.user;
}

export async function assistantSearch(
  query: string,
  frameImageUrl?: string
): Promise<AssistantResponse> {
  const store = await readStore();
  const garments = store.garments.map(normalizeGarment);
  const interactionState = buildInteractionState(store.interactions);
  const recommendationProfile = buildRecommendationProfile({
    styleKeywords: store.user.styleKeywords,
    interactionState
  });
  const normalizedQuery = query.toLowerCase();
  const occasion = inferOccasion(query);
  const intent = inferIntent(query);
  const keywords = normalizedQuery.split(/[\s,.;!?]+/).filter(Boolean);
  const preferredMode = inferFrameMode(query, intent);
  const preferredPose = inferPose(query);
  const frameContext = frameImageUrl
    ? await analyzeLiveFrame({
        query,
        intent,
        frameImageUrl,
        preferredMode,
        preferredPose
      })
    : undefined;
  const searchableKeywords = dedupeKeywords([
    ...(keywords.length ? keywords : [normalizedQuery]),
    ...(frameContext?.searchKeywords ?? [])
  ]);

  const matchedGarments = garments
    .map((garment) => ({
      garment,
      score: scoreGarmentMatch({
        garment,
        normalizedQuery,
        searchableKeywords,
        frameContext
      })
    }))
    .filter((item) => item.score > 0)
    .sort(
      (left, right) =>
        right.score - left.score || left.garment.name.localeCompare(right.garment.name)
    )
    .slice(0, 5)
    .map((item) => item.garment);

  const baseSuggestions = buildOutfitRecommendations(garments, occasion, 3, {
    ...recommendationProfile,
    priorityIds: matchedGarments.map((garment) => garment.id)
  });
  const suggestions = await enhanceRecommendationsWithAI({
    occasion,
    outfits: baseSuggestions,
    city: store.user.city,
    styleKeywords: store.user.styleKeywords,
    mode: "assistant"
  });
  const frameAnalysis =
    frameImageUrl && frameContext
      ? buildFrameAnalysis({
          query,
          frameImageUrl,
          frameContext,
          matchedGarments,
          suggestions
        })
      : undefined;

  const frameLeadText = frameAnalysis
    ? frameAnalysis.mode === "garment"
      ? frameAnalysis.provider === "openai"
        ? "I checked the garment in the current frame first. "
        : "I checked the garment in the current frame with the local fallback first. "
      : frameAnalysis.provider === "openai"
        ? "I checked the current outfit frame first. "
        : "I checked the current outfit frame with the local fallback first. "
    : "";

  const matchedNames = matchedGarments.map((item) => item.name).join(", ");
  const leadSuggestion = suggestions[0];
  const leadReasonText = leadSuggestion?.reasons.slice(0, 2).join(" ");
  const answer =
    intent === "log_item"
      ? matchedGarments.length
        ? `I found similar pieces in your wardrobe, including ${matchedNames}. If this is a new item, you can still save it as a fresh entry and build looks around it.`
        : "This looks more like a new item intake request. You can save the garment first and then generate looks around it."
      : matchedGarments.length
        ? `I found wardrobe matches such as ${matchedNames}.`
        : `I re-ranked your wardrobe for a ${occasionLabel(occasion)} scenario.`;

  const suggestionSummary = leadSuggestion
    ? `The strongest option right now is "${leadSuggestion.title}" with ${leadSuggestion.garments.length} pieces. ${leadReasonText ?? leadSuggestion.summary}`
    : "I could not build a strong lead look yet, so try adding a little more detail about the scenario or the garment.";

  const fallbackAnswer = `${frameLeadText}${answer} ${suggestionSummary}`.trim();
  const aiReply = await refineAssistantReplyWithAI({
    query,
    occasion,
    intent,
    matchedGarments,
    suggestions,
    baseAnswer: fallbackAnswer,
    frameSummary: frameAnalysis?.summary
  });

  return {
    inferredOccasion: occasion,
    matchedGarments,
    suggestions,
    answer: aiReply?.answer ?? fallbackAnswer,
    aiSource: aiReply?.aiSource ?? suggestions.find((item) => item.aiSource && item.aiSource !== "rule")?.aiSource ?? "rule",
    detectedIntent: intent,
    videoTips: buildVideoTips(occasion, intent),
    followUpPrompts: aiReply?.followUpPrompts?.length
      ? aiReply.followUpPrompts
      : buildFollowUps(occasion, intent),
    frameAnalysis
  };
}

export async function createGarments(
  input: Array<{
    name: string;
    category: GarmentCategory;
    color: string;
    colorHex: string;
    pattern: GarmentPattern;
    season: Season;
    warmth: number;
    notes?: string;
    brand?: string;
    material?: string | null;
    imageUrl?: string;
    tags?: string[];
  }>
) {
  const store = await readStore();
  const created = input.map((item) => ({
    id: nextId("garment"),
    name: item.name,
    category: item.category,
    color: item.color,
    colorHex: item.colorHex,
    pattern: item.pattern,
    season: item.season,
    warmth: item.warmth,
    wearCount: 0,
    lastWornAt: null,
    imageUrl: item.imageUrl ?? null,
    notes: item.notes ?? null,
    brand: item.brand ?? null,
    material: item.material ?? null,
    tags: item.tags ?? [],
    createdAt: new Date().toISOString()
  }));

  store.garments = [...created, ...store.garments];
  await writeStore(store);

  return created.map(normalizeGarment);
}

export async function deleteGarment(garmentId: string): Promise<boolean> {
  const store = await readStore();
  const exists = store.garments.some((item) => item.id === garmentId);
  if (!exists) return false;

  store.garments = store.garments.filter((item) => item.id !== garmentId);

  store.outfits = (store.outfits ?? []).filter(
    (outfit) => !(outfit.garmentIds ?? []).includes(garmentId)
  );

  store.interactions = (store.interactions ?? []).filter(
    (interaction) => interaction.garmentId !== garmentId
  );

  await writeStore(store);
  return true;
}
