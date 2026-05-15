import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

import { createGarmentArtwork } from "@/lib/mock-art";
import type {
  GarmentCategory,
  GarmentPattern,
  Occasion,
  Season
} from "@/lib/domain";
import type {
  GarmentCardData,
  InteractionState,
  InteractionType,
  OutfitRecommendation
} from "@/lib/types";

export type StoredUser = {
  id: string;
  name: string;
  city: string | null;
  styleKeywords: string[];
};

export type StoredGarment = {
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

export type StoredOutfit = {
  id: string;
  title: string;
  occasion: Occasion;
  score: number;
  summary: string;
  stylistNote: string;
  garmentIds: string[];
  tags: string[];
};

export type StoredInteraction = {
  id: string;
  type: InteractionType;
  garmentId?: string;
  outfitId?: string;
  createdAt: string;
};

export type ClosetDb = {
  user: StoredUser;
  garments: StoredGarment[];
  outfits: StoredOutfit[];
  interactions: StoredInteraction[];
};

const DATA_FILE = path.join(process.cwd(), "data", "closet.json");

export async function readStore() {
  const raw = await fs.readFile(DATA_FILE, "utf8");
  return JSON.parse(raw) as ClosetDb;
}

export async function writeStore(data: ClosetDb) {
  await fs.writeFile(DATA_FILE, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

export function normalizeGarment(garment: StoredGarment): GarmentCardData {
  return {
    ...garment,
    material: garment.material ?? null,
    imageUrl:
      garment.imageUrl ??
      createGarmentArtwork({
        category: garment.category,
        colorHex: garment.colorHex,
        label: garment.name.slice(0, 4)
      })
  };
}

export function materializeOutfit(
  outfit: StoredOutfit,
  garments: GarmentCardData[]
): OutfitRecommendation {
  return {
    ...outfit,
    garments: garments.filter((garment) => outfit.garmentIds.includes(garment.id)),
    reasons: ["Saved or seeded from the local wardrobe dataset."],
    aiSource: "rule"
  };
}

export function buildInteractionState(interactions: StoredInteraction[]): InteractionState {
  const likedOutfitIds = new Set<string>();
  const dislikedOutfitIds = new Set<string>();
  const savedOutfitIds = new Set<string>();
  const sharedOutfitIds = new Set<string>();
  const wornTodayOutfitIds = new Set<string>();
  const todayKey = new Date().toISOString().slice(0, 10);

  for (const interaction of interactions) {
    if (!interaction.outfitId) {
      continue;
    }

    if (interaction.type === "LIKE") {
      likedOutfitIds.add(interaction.outfitId);
    }

    if (interaction.type === "DISLIKE") {
      dislikedOutfitIds.add(interaction.outfitId);
    }

    if (interaction.type === "SAVE") {
      savedOutfitIds.add(interaction.outfitId);
    }

    if (interaction.type === "SHARE") {
      sharedOutfitIds.add(interaction.outfitId);
    }

    if (
      interaction.type === "WORE" &&
      interaction.createdAt.slice(0, 10) === todayKey
    ) {
      wornTodayOutfitIds.add(interaction.outfitId);
    }
  }

  return {
    likedOutfitIds: [...likedOutfitIds],
    dislikedOutfitIds: [...dislikedOutfitIds],
    savedOutfitIds: [...savedOutfitIds],
    sharedOutfitIds: [...sharedOutfitIds],
    wornTodayOutfitIds: [...wornTodayOutfitIds]
  };
}

export function nextId(prefix: string) {
  return `${prefix}-${randomUUID()}`;
}
