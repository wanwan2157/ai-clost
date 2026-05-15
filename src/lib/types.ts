import type {
  AssistantIntent,
  GarmentCategory,
  GarmentPattern,
  Occasion,
  Season
} from "@/lib/domain";

export type InteractionType = "LIKE" | "SAVE" | "SHARE" | "DISLIKE" | "WORE";
export type AITextSource = "rule" | "qwen" | "openai";

export type GarmentCropBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type StyleSignal = {
  date: string;
  luckyColor: string;
  avoidColor: string;
  palette: string[];
  avoidPalette: string[];
  basis: string;
  summary: string;
  source: "juhe" | "derived";
  notes: string[];
};

export type GarmentCardData = {
  id: string;
  name: string;
  category: GarmentCategory;
  color: string;
  colorHex: string;
  pattern: GarmentPattern;
  season: Season;
  warmth: number;
  wearCount: number;
  lastWornAt: string | null;
  imageUrl: string | null;
  notes: string | null;
  brand: string | null;
  material: string | null;
  tags: string[];
  createdAt: string;
};

export type OutfitRecommendation = {
  id: string;
  title: string;
  occasion: Occasion;
  score: number;
  summary: string;
  stylistNote: string;
  garments: GarmentCardData[];
  reasons: string[];
  tags: string[];
  aiSource?: AITextSource;
};

export type DashboardData = {
  user: {
    id: string;
    name: string;
    city: string | null;
    styleKeywords: string[];
  };
  stats: {
    totalGarments: number;
    dormantPieces: number;
    mostUsedColor: string;
    savedLooks: number;
  };
  weather: {
    city: string;
    temperatureC: number;
    summary: string;
    source: "live" | "hybrid" | "manual" | "fallback";
  };
  styleSignal: StyleSignal;
  todayRecommendations: OutfitRecommendation[];
  spotlight: GarmentCardData[];
};

export type GarmentDetailData = {
  garment: GarmentCardData;
  relatedLooks: OutfitRecommendation[];
  history: {
    label: string;
    date: string;
  }[];
};

export type AssistantResponse = {
  inferredOccasion: Occasion;
  matchedGarments: GarmentCardData[];
  suggestions: OutfitRecommendation[];
  answer: string;
  aiSource?: AITextSource;
  detectedIntent: AssistantIntent;
  videoTips: string[];
  followUpPrompts: string[];
  frameAnalysis?: {
    source: "live_frame";
    mode: "garment" | "look";
    confidence: "heuristic" | "model";
    provider?: "heuristic" | "openai" | "qwen";
    model?: string;
    frameUrl: string;
    summary: string;
    notes: string[];
    garmentProcessing?: Pick<
      GarmentProcessingResult,
      "cleanedPreviewUrl" | "flatLayUrl" | "metadata"
    >;
    bodyParsing?: BodyParsingResult;
  };
};

export type InteractionState = {
  likedOutfitIds: string[];
  dislikedOutfitIds: string[];
  savedOutfitIds: string[];
  sharedOutfitIds: string[];
  wornTodayOutfitIds: string[];
};

export type InteractionMutationResult = {
  type: InteractionType;
  targetId: string;
  active: boolean;
  state: InteractionState;
};

export type GarmentProcessingResult = {
  provider?: "heuristic" | "openai" | "qwen";
  originalUrl: string;
  cutoutUrl: string;
  flatLayUrl: string;
  cleanedPreviewUrl: string;
  metadata: {
    name: string;
    category: GarmentCategory;
    color: string;
    colorHex: string;
    pattern: GarmentPattern;
    season: Season;
    material: string | null;
    warmth: number;
    tags: string[];
  };
  extraction: {
    focus: "upper" | "lower" | "full" | "shoes" | "accessory" | "auto";
    crop: GarmentCropBox;
    note: string;
  };
  pipeline: {
    stage: string;
    status: "done" | "ready" | "pending";
    note: string;
  }[];
  nextActions: string[];
};

export type BodyParsingResult = {
  silhouetteUrl: string;
  keypoints: Array<{
    name: string;
    x: number;
    y: number;
  }>;
  segments: Array<{
    name: string;
    coverage: number;
  }>;
  notes: string[];
};

export type VirtualTryOnResult = {
  previewUrl: string;
  bodyParsing: BodyParsingResult;
  stylingNotes: string[];
  blendSteps: string[];
  score: number;
  engine?: "mock" | "ootd";
  mode?: "preview" | "real";
  warnings?: string[];
  debug?: {
    modelType?: "hd" | "dc";
    category?: "upperbody" | "lowerbody" | "dress";
    primaryGarmentName?: string;
    usedModelPhoto?: boolean;
  };
};

export type DailyWeatherSource = "live" | "hybrid" | "manual" | "fallback";

export type DailyRecommendationResult = {
  weather: {
    city: string;
    summary: string;
    temperatureC: number;
    raining: boolean;
    source: DailyWeatherSource;
    provider?: string;
    timezone?: string;
    fetchedAt?: string;
    notes: string[];
  };
  styleSignal: StyleSignal;
  recommendations: OutfitRecommendation[];
  reminders: string[];
  templates: Array<{
    title: string;
    count: number;
    description: string;
  }>;
};
