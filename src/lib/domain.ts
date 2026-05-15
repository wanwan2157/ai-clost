export const garmentCategories = [
  "TOP",
  "BOTTOM",
  "OUTERWEAR",
  "DRESS",
  "SHOES",
  "ACCESSORY"
] as const;

export const garmentPatterns = [
  "SOLID",
  "STRIPED",
  "CHECKED",
  "PRINTED",
  "TEXTURED"
] as const;

export const seasons = ["SPRING", "SUMMER", "AUTUMN", "WINTER"] as const;

export const occasions = [
  "COMMUTE",
  "DATE",
  "WEEKEND",
  "SPORT",
  "PARTY",
  "TRAVEL",
  "EVERYDAY"
] as const;

export type GarmentCategory = (typeof garmentCategories)[number];
export type GarmentPattern = (typeof garmentPatterns)[number];
export type Season = (typeof seasons)[number];
export type Occasion = (typeof occasions)[number];
export type Locale = "zh" | "en";
export type Theme = "light" | "dark";
export type AssistantIntent = "style_check" | "planning" | "log_item";
