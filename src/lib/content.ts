import type {
  GarmentCategory,
  GarmentPattern,
  Locale,
  Occasion,
  Season
} from "@/lib/domain";

export const colorOptions = [
  { value: "Black", hex: "#1c1c1a", en: "Black" },
  { value: "White", hex: "#f8f4ec", en: "White" },
  { value: "Blue", hex: "#6e90b8", en: "Blue" },
  { value: "Navy", hex: "#2f4667", en: "Navy" },
  { value: "Cream", hex: "#ede0cd", en: "Cream" },
  { value: "Sand", hex: "#ccb08d", en: "Sand" },
  { value: "Sage", hex: "#8ba38f", en: "Sage" },
  { value: "Green", hex: "#4a8c5c", en: "Green" },
  { value: "Indigo", hex: "#44557d", en: "Indigo" },
  { value: "Rose", hex: "#cf9ea6", en: "Rose" },
  { value: "Red", hex: "#b83a3a", en: "Red" },
  { value: "Burgundy", hex: "#7a2b3d", en: "Burgundy" },
  { value: "Silver", hex: "#b8b8bf", en: "Silver" },
  { value: "Charcoal", hex: "#50525a", en: "Charcoal" },
  { value: "Olive", hex: "#6d7453", en: "Olive" },
  { value: "Camel", hex: "#b78c62", en: "Camel" },
  { value: "Brown", hex: "#6b4226", en: "Brown" },
  { value: "Beige", hex: "#c8b99a", en: "Beige" }
] as const;

const categoryLabels: Record<GarmentCategory, string> = {
  TOP: "Tops",
  BOTTOM: "Bottoms",
  OUTERWEAR: "Outerwear",
  DRESS: "Dresses",
  SHOES: "Shoes",
  ACCESSORY: "Accessories"
};

const patternLabels: Record<GarmentPattern, string> = {
  SOLID: "Solid",
  STRIPED: "Striped",
  CHECKED: "Checked",
  PRINTED: "Printed",
  TEXTURED: "Textured"
};

const seasonLabels: Record<Season, string> = {
  SPRING: "Spring",
  SUMMER: "Summer",
  AUTUMN: "Autumn",
  WINTER: "Winter"
};

const occasionLabels: Record<Occasion, string> = {
  COMMUTE: "Commute",
  DATE: "Date",
  WEEKEND: "Weekend",
  SPORT: "Sport",
  PARTY: "Party",
  TRAVEL: "Travel",
  EVERYDAY: "Everyday"
};

const englishCopy = {
  brand: {
    title: "STYLEMATE",
    subtitle: "AI Styling Companion"
  },
  nav: {
    home: "Home",
    wardrobe: "Wardrobe",
    outfits: "Looks",
    studio: "AI Studio",
    chatAssistant: "Chat Assistant",
    videoAssistant: "Video Assistant",
    manual: "Manual",
    profile: "Profile"
  },
  common: {
    quickStart: "Quick Start",
    viewAll: "View all",
    upload: "Upload pieces",
    videoStylist: "Video Assistant",
    chatStylist: "Chat Assistant",
    save: "Save look",
    share: "Share card",
    openCamera: "Open camera",
    loading: "Loading...",
    noData: "Nothing here yet. Start by adding a few pieces."
  },
  home: {
    title: "Welcome back",
    subtitle: "Your personal AI styling companion.",
    summaryTitle: "Today",
    summaryBody: "Your wardrobe is ready for a fast decision."
  },
  wardrobe: {
    title: "Wardrobe",
    subtitle: "Upload, split, tag, and clean your garment library.",
    uploadTitle: "Add pieces",
    uploadBody:
      "Single photos can be autofilled. Tall full-body photos can be split into top and bottom."
  },
  outfits: {
    title: "Outfits",
    subtitle: "Review full looks, mark what you wore, and export a share card."
  },
  assistant: {
    title: "Styling Assistant",
    subtitle: "Use text for quick advice or video and voice for live wardrobe guidance."
  },
  profile: {
    title: "Settings",
    subtitle: "Manage location, style tags, and display preferences."
  }
} as const;

export const copy = {
  en: englishCopy,
  zh: englishCopy
} as const;

const zhCategoryMap: Record<string, GarmentCategory> = {
  "\u4e0a\u8863": "TOP",
  "\u88e4\u5b50": "BOTTOM",
  "\u4e0b\u88c5": "BOTTOM",
  "\u534a\u8eab\u88d9": "BOTTOM",
  "\u88d9\u5b50": "DRESS",
  "\u8fde\u8863\u88d9": "DRESS",
  "\u5916\u5957": "OUTERWEAR",
  "\u5927\u8863": "OUTERWEAR",
  "\u978b\u5b50": "SHOES",
  "\u978b": "SHOES",
  "\u914d\u9970": "ACCESSORY",
  "\u5305": "ACCESSORY"
};

const zhPatternMap: Record<string, GarmentPattern> = {
  "\u7eaf\u8272": "SOLID",
  "\u7d20\u8272": "SOLID",
  "\u6761\u7eb9": "STRIPED",
  "\u683c\u5b50": "CHECKED",
  "\u683c\u7eb9": "CHECKED",
  "\u5370\u82b1": "PRINTED",
  "\u56fe\u6848": "PRINTED",
  "\u808b\u7406": "TEXTURED",
  "\u7f16\u7ec7": "TEXTURED"
};

const zhSeasonMap: Record<string, Season> = {
  "\u6625\u5b63": "SPRING",
  "\u6625": "SPRING",
  "\u590f\u5b63": "SUMMER",
  "\u590f": "SUMMER",
  "\u79cb\u5b63": "AUTUMN",
  "\u79cb": "AUTUMN",
  "\u51ac\u5b63": "WINTER",
  "\u51ac": "WINTER"
};

const zhColorMap: Record<string, string> = {
  "\u9ed1\u8272": "Black",
  "\u767d\u8272": "White",
  "\u84dd\u8272": "Blue",
  "\u6df1\u84dd": "Navy",
  "\u85cf\u84dd": "Navy",
  "\u7c73\u8272": "Cream",
  "\u7c73\u767d": "Cream",
  "\u6c99\u8272": "Sand",
  "\u5361\u5176": "Sand",
  "\u9f20\u5c3e\u8349\u7eff": "Sage",
  "\u8349\u7eff": "Sage",
  "\u7eff\u8272": "Green",
  "\u9752\u8272": "Green",
  "\u9752": "Green",
  "\u7d2b\u8272": "Indigo",
  "\u7c89\u8272": "Rose",
  "\u7c89": "Rose",
  "\u73ab\u7470": "Rose",
  "\u7ea2\u8272": "Red",
  "\u9152\u7ea2": "Burgundy",
  "\u67a3\u7ea2": "Burgundy",
  "\u94f6\u8272": "Silver",
  "\u7070\u8272": "Charcoal",
  "\u6df1\u7070": "Charcoal",
  "\u6a44\u6984\u7eff": "Olive",
  "\u519b\u7eff": "Olive",
  "\u9a7c\u8272": "Camel",
  "\u68d5\u8272": "Brown",
  "\u5496\u5561": "Brown",
  "\u7c73\u9a7c": "Beige",
  "\u674f\u8272": "Beige"
};

export function getCategoryLabel(_locale: Locale, value: GarmentCategory) {
  const key = zhCategoryMap[value] ?? value;
  return categoryLabels[key as GarmentCategory] ?? value;
}

export function getPatternLabel(_locale: Locale, value: GarmentPattern) {
  const key = zhPatternMap[value] ?? value;
  return patternLabels[key as GarmentPattern] ?? value;
}

export function getSeasonLabel(_locale: Locale, value: Season) {
  const key = zhSeasonMap[value] ?? value;
  return seasonLabels[key as Season] ?? value;
}

export function getOccasionLabel(_locale: Locale, value: Occasion) {
  return occasionLabels[value] ?? value;
}

export function garmentDisplayName(garment: {
  name: string;
  category: GarmentCategory | string;
  color: string;
}) {
  const name = garment.name.trim();
  const isCJK = /[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/.test(name);
  const isNumericId = /^\d[\d_-]*$/.test(name) || /^img[_-]?\d+/i.test(name);

  if (!name || isCJK || isNumericId) {
    const mappedColor = zhColorMap[garment.color];
    const colorEn = mappedColor
      ? colorOptions.find((c) => c.value === mappedColor)?.en ?? mappedColor
      : colorOptions.find((c) => c.value === garment.color)?.en ?? garment.color;
    const catKey = (zhCategoryMap[garment.category] ?? garment.category) as GarmentCategory;
    const catEn = categoryLabels[catKey] ?? garment.category;
    return `${colorEn} ${catEn}`;
  }

  return name;
}

export function getColorLabel(_locale: Locale, value: string) {
  const mapped = zhColorMap[value];
  if (mapped) {
    const color = colorOptions.find((item) => item.value === mapped);
    return color?.en ?? mapped;
  }

  const color = colorOptions.find((item) => item.value === value);
  return color?.en ?? value;
}
