import type { GarmentCategory } from "@/lib/domain";

const silhouettes: Record<GarmentCategory, string> = {
  TOP: "M72 36 L98 24 L116 44 L140 52 L132 140 L108 146 L96 92 L64 92 L52 146 L28 140 L20 52 L44 44 L62 24 Z",
  BOTTOM:
    "M56 24 L108 24 L120 52 L104 148 L84 148 L76 84 L68 148 L48 148 L32 52 Z",
  OUTERWEAR:
    "M64 20 L100 20 L118 44 L142 58 L130 148 L106 148 L98 86 L66 86 L58 148 L34 148 L22 58 L46 44 Z",
  DRESS:
    "M72 22 L96 22 L118 46 L102 66 L126 148 L42 148 L66 66 L50 46 Z",
  SHOES:
    "M42 110 L86 110 L120 128 L130 146 L72 146 L50 134 Z M18 116 L46 116 L64 128 L72 146 L30 146 L20 136 Z",
  ACCESSORY:
    "M80 20 C110 20 132 42 132 72 C132 108 106 132 80 148 C54 132 28 108 28 72 C28 42 50 20 80 20 Z"
};

const seamOverlays: Record<GarmentCategory, string> = {
  TOP: '<path d="M80 34 V144" stroke="#ffffff" stroke-opacity="0.18" stroke-width="2" /><path d="M48 64 H112" stroke="#ffffff" stroke-opacity="0.14" stroke-width="2" />',
  BOTTOM:
    '<path d="M78 24 V148" stroke="#ffffff" stroke-opacity="0.16" stroke-width="2" /><path d="M54 48 H110" stroke="#ffffff" stroke-opacity="0.12" stroke-width="2" />',
  OUTERWEAR:
    '<path d="M80 20 V148" stroke="#ffffff" stroke-opacity="0.18" stroke-width="2" /><path d="M54 58 H106" stroke="#ffffff" stroke-opacity="0.14" stroke-width="2" />',
  DRESS:
    '<path d="M80 22 V148" stroke="#ffffff" stroke-opacity="0.18" stroke-width="2" /><path d="M60 74 H100" stroke="#ffffff" stroke-opacity="0.14" stroke-width="2" />',
  SHOES:
    '<path d="M18 132 H130" stroke="#ffffff" stroke-opacity="0.12" stroke-width="2" />',
  ACCESSORY:
    '<circle cx="80" cy="72" r="40" stroke="#ffffff" stroke-opacity="0.16" stroke-width="2" />'
};

function toDataUrl(svg: string) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function hexToRgb(hex: string) {
  const normalized = hex.replace("#", "");
  const safeHex =
    normalized.length === 3
      ? normalized
          .split("")
          .map((part) => `${part}${part}`)
          .join("")
      : normalized;

  return {
    r: parseInt(safeHex.slice(0, 2), 16),
    g: parseInt(safeHex.slice(2, 4), 16),
    b: parseInt(safeHex.slice(4, 6), 16)
  };
}

function toHex(value: number) {
  return Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0");
}

function mixHex(left: string, right: string, ratio: number) {
  const a = hexToRgb(left);
  const b = hexToRgb(right);

  return `#${toHex(a.r + (b.r - a.r) * ratio)}${toHex(a.g + (b.g - a.g) * ratio)}${toHex(a.b + (b.b - a.b) * ratio)}`;
}

function garmentGradient(id: string, colorHex: string) {
  const lighter = mixHex(colorHex, "#ffffff", 0.22);
  const darker = mixHex(colorHex, "#111111", 0.18);

  return `
    <linearGradient id="${id}" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0%" stop-color="${lighter}" />
      <stop offset="45%" stop-color="${colorHex}" />
      <stop offset="100%" stop-color="${darker}" />
    </linearGradient>
  `;
}

export function createGarmentArtwork({
  category,
  colorHex,
  label
}: {
  category: GarmentCategory;
  colorHex: string;
  label: string;
}) {
  const shadow = mixHex(colorHex, "#111111", 0.55);
  const bgLight = mixHex(colorHex, "#faf5ed", 0.88);
  const bgWarm = mixHex(colorHex, "#efe3d2", 0.9);
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="280" height="340" viewBox="0 0 160 180" fill="none">
      <defs>
        <linearGradient id="bg" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stop-color="${bgLight}" />
          <stop offset="100%" stop-color="${bgWarm}" />
        </linearGradient>
        <filter id="shadow" x="-40%" y="-40%" width="180%" height="200%">
          <feDropShadow dx="0" dy="12" stdDeviation="10" flood-color="${shadow}" flood-opacity="0.18" />
        </filter>
        ${garmentGradient("cloth", colorHex)}
      </defs>
      <rect width="160" height="180" rx="24" fill="url(#bg)" />
      <circle cx="126" cy="30" r="22" fill="#ffffff" fill-opacity="0.54" />
      <ellipse cx="78" cy="146" rx="44" ry="10" fill="${shadow}" fill-opacity="0.10" />
      <g filter="url(#shadow)">
        <path d="${silhouettes[category]}" fill="url(#cloth)" />
        ${seamOverlays[category]}
      </g>
      <rect x="16" y="144" width="128" height="24" rx="12" fill="#ffffff" fill-opacity="0.72" />
      <text x="24" y="159" fill="#27231f" fill-opacity="0.82" font-family="Helvetica, Arial, sans-serif" font-size="11">${label}</text>
      <text x="24" y="172" fill="#27231f" fill-opacity="0.46" font-family="Helvetica, Arial, sans-serif" font-size="8">${category}</text>
    </svg>
  `;

  return toDataUrl(svg);
}

export function createFlatLayArtwork({
  category,
  colorHex,
  label,
  stage
}: {
  category: GarmentCategory;
  colorHex: string;
  label: string;
  stage: "cutout" | "flatlay" | "cleaned";
}) {
  const bg =
    stage === "cutout"
      ? "transparent"
      : stage === "cleaned"
        ? "#f4efe7"
        : "#f8f5ef";
  const shadow = mixHex(colorHex, "#111111", 0.55);
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="360" height="420" viewBox="0 0 180 200" fill="none">
      <defs>
        <filter id="shadow" x="-40%" y="-40%" width="180%" height="200%">
          <feDropShadow dx="0" dy="14" stdDeviation="10" flood-color="${shadow}" flood-opacity="0.16" />
        </filter>
        ${garmentGradient("cloth", colorHex)}
      </defs>
      <rect width="180" height="200" rx="28" fill="${bg}" />
      ${
        stage === "flatlay"
          ? '<path d="M20 40H160M20 80H160M20 120H160M20 160H160M40 20V180M80 20V180M120 20V180" stroke="#ded5c7" stroke-width="1" stroke-dasharray="3 4" />'
          : ""
      }
      <ellipse cx="90" cy="154" rx="48" ry="12" fill="${shadow}" fill-opacity="0.10" />
      <g filter="url(#shadow)">
        <path d="${silhouettes[category]}" fill="url(#cloth)" />
        ${seamOverlays[category]}
      </g>
      <rect x="18" y="166" width="144" height="20" rx="10" fill="#ffffff" fill-opacity="0.72" />
      <text x="28" y="179" fill="#2b241d" fill-opacity="0.74" font-family="Helvetica, Arial, sans-serif" font-size="11">${label}</text>
    </svg>
  `;

  return toDataUrl(svg);
}

export function createBodyParseArtwork({
  pose = "front",
  topColorHex = "#d8ddd8",
  bottomColorHex = "#c7c1b5"
}: {
  pose?: "front" | "casual" | "power";
  topColorHex?: string;
  bottomColorHex?: string;
}) {
  const arms =
    pose === "power"
      ? `<path d="M42 68 L22 92 L30 100 L52 76" fill="#d6b299" /><path d="M118 68 L138 92 L130 100 L108 76" fill="#d6b299" />`
      : pose === "casual"
        ? `<path d="M42 68 L28 98 L36 104 L52 78" fill="#d6b299" /><path d="M118 68 L132 88 L126 96 L108 76" fill="#d6b299" />`
        : `<path d="M42 68 L24 90 L32 98 L52 76" fill="#d6b299" /><path d="M118 68 L136 90 L128 98 L108 76" fill="#d6b299" />`;

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="360" height="480" viewBox="0 0 160 220" fill="none">
      <rect width="160" height="220" rx="28" fill="#f6f0e8" />
      <circle cx="80" cy="34" r="18" fill="#d6b299" />
      ${arms}
      <rect x="50" y="54" width="60" height="58" rx="18" fill="${topColorHex}" />
      <path d="M56 112 H104 L114 178 H46 Z" fill="${bottomColorHex}" />
      <path d="M64 178 L58 214 H42 L48 176 Z M96 178 L112 176 L118 214 H102 Z" fill="#2f2c2a" fill-opacity="0.86" />
      <circle cx="80" cy="34" r="26" stroke="#cabca8" stroke-dasharray="4 5" />
      <path d="M80 54 V178" stroke="#cabca8" stroke-dasharray="4 5" />
      <path d="M40 112 H120" stroke="#cabca8" stroke-dasharray="4 5" />
    </svg>
  `;

  return toDataUrl(svg);
}

export function createTryOnArtwork({
  pose = "front",
  topColorHex,
  bottomColorHex,
  outerwearColorHex,
  accentColorHex,
  title
}: {
  pose?: "front" | "casual" | "power";
  topColorHex?: string;
  bottomColorHex?: string;
  outerwearColorHex?: string;
  accentColorHex?: string;
  title: string;
}) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="540" height="720" viewBox="0 0 220 300" fill="none">
      <defs>
        <linearGradient id="bg" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stop-color="#f8f2ea" />
          <stop offset="100%" stop-color="#e8e0d7" />
        </linearGradient>
      </defs>
      <rect width="220" height="300" rx="34" fill="url(#bg)" />
      <circle cx="168" cy="48" r="22" fill="${accentColorHex ?? "#c68561"}" fill-opacity="0.18" />
      <image href="${createBodyParseArtwork({
        pose,
        topColorHex: topColorHex ?? "#d8ddd8",
        bottomColorHex: bottomColorHex ?? "#c7c1b5"
      })}" x="30" y="24" width="160" height="220" />
      ${
        outerwearColorHex
          ? `<path d="M74 78 H146 L162 104 L152 198 H126 L118 128 H102 L94 198 H68 L58 104 Z" fill="${outerwearColorHex}" fill-opacity="0.82" />`
          : ""
      }
      <rect x="26" y="236" width="168" height="44" rx="18" fill="#ffffff" fill-opacity="0.78" />
      <text x="40" y="256" fill="#241e18" font-family="Helvetica, Arial, sans-serif" font-size="10">Virtual try-on preview</text>
      <text x="40" y="270" fill="#241e18" font-family="Helvetica, Arial, sans-serif" font-size="14">${title}</text>
    </svg>
  `;

  return toDataUrl(svg);
}
