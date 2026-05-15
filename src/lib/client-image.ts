"use client";

import { colorOptions, garmentDisplayName } from "@/lib/content";
import type { GarmentCategory } from "@/lib/domain";
import type { GarmentCropBox, OutfitRecommendation } from "@/lib/types";

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function colorDistance(hexA: string, hexB: string) {
  const a = hexA.replace("#", "");
  const b = hexB.replace("#", "");
  const ar = parseInt(a.slice(0, 2), 16);
  const ag = parseInt(a.slice(2, 4), 16);
  const ab = parseInt(a.slice(4, 6), 16);
  const br = parseInt(b.slice(0, 2), 16);
  const bg = parseInt(b.slice(2, 4), 16);
  const bb = parseInt(b.slice(4, 6), 16);

  return Math.sqrt((ar - br) ** 2 + (ag - bg) ** 2 + (ab - bb) ** 2);
}

export function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function loadImage(sourceUrl: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = (error) => reject(error);
    image.src = sourceUrl;
  });
}

export async function readImageSize(sourceUrl: string) {
  const image = await loadImage(sourceUrl);
  return {
    width: image.naturalWidth,
    height: image.naturalHeight
  };
}

export function defaultCropForCategory(category: GarmentCategory): GarmentCropBox {
  switch (category) {
    case "TOP":
    case "OUTERWEAR":
      return { x: 0.16, y: 0.22, width: 0.68, height: 0.38 };
    case "BOTTOM":
      return { x: 0.18, y: 0.5, width: 0.64, height: 0.34 };
    case "DRESS":
      return { x: 0.14, y: 0.16, width: 0.72, height: 0.66 };
    case "SHOES":
      return { x: 0.18, y: 0.7, width: 0.64, height: 0.2 };
    case "ACCESSORY":
      return { x: 0.26, y: 0.24, width: 0.48, height: 0.3 };
    default:
      return { x: 0.12, y: 0.18, width: 0.76, height: 0.62 };
  }
}

export function isLikelyFullBodyUpload(size: { width: number; height: number }) {
  return size.height / size.width >= 1.25;
}

export function buildTopBottomSplitCrops(): Array<{
  id: "upper" | "lower";
  category: "TOP" | "BOTTOM";
  label: string;
  crop: GarmentCropBox;
}> {
  return [
    {
      id: "upper",
      category: "TOP",
      label: "Detected top",
      crop: { x: 0.18, y: 0.22, width: 0.64, height: 0.3 }
    },
    {
      id: "lower",
      category: "BOTTOM",
      label: "Detected bottom",
      crop: { x: 0.2, y: 0.52, width: 0.6, height: 0.3 }
    }
  ];
}

export function resolveCropPixels(box: GarmentCropBox, width: number, height: number) {
  const x = clamp(Math.round(box.x * width), 0, width - 1);
  const y = clamp(Math.round(box.y * height), 0, height - 1);
  const cropWidth = clamp(Math.round(box.width * width), 1, width - x);
  const cropHeight = clamp(Math.round(box.height * height), 1, height - y);

  return {
    x,
    y,
    width: cropWidth,
    height: cropHeight
  };
}

export async function cropGarmentImage(sourceUrl: string, crop: GarmentCropBox) {
  const image = await loadImage(sourceUrl);
  const box = resolveCropPixels(crop, image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = box.width;
  canvas.height = box.height;
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas is not available.");
  }

  context.drawImage(
    image,
    box.x,
    box.y,
    box.width,
    box.height,
    0,
    0,
    box.width,
    box.height
  );

  return canvas.toDataURL("image/jpeg", 0.92);
}

async function framedVariant(input: {
  sourceUrl: string;
  crop: GarmentCropBox;
  width: number;
  height: number;
  background: string;
  padding: number;
  saturation?: number;
  contrast?: number;
}) {
  const image = await loadImage(input.sourceUrl);
  const box = resolveCropPixels(input.crop, image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = input.width;
  canvas.height = input.height;
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas is not available.");
  }

  context.fillStyle = input.background;
  context.fillRect(0, 0, input.width, input.height);

  const drawWidth = input.width - input.padding * 2;
  const drawHeight = input.height - input.padding * 2;
  const scale = Math.min(drawWidth / box.width, drawHeight / box.height);
  const targetWidth = box.width * scale;
  const targetHeight = box.height * scale;
  const offsetX = (input.width - targetWidth) / 2;
  const offsetY = (input.height - targetHeight) / 2;

  context.filter = `saturate(${input.saturation ?? 1}) contrast(${input.contrast ?? 1})`;
  context.drawImage(
    image,
    box.x,
    box.y,
    box.width,
    box.height,
    offsetX,
    offsetY,
    targetWidth,
    targetHeight
  );
  context.filter = "none";

  return canvas.toDataURL("image/jpeg", 0.92);
}

export async function estimateDominantColor(sourceUrl: string, crop: GarmentCropBox) {
  const image = await loadImage(sourceUrl);
  const box = resolveCropPixels(crop, image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(24, Math.round(box.width / 6));
  canvas.height = Math.max(24, Math.round(box.height / 6));
  const context = canvas.getContext("2d", { willReadFrequently: true });

  if (!context) {
    throw new Error("Canvas is not available.");
  }

  context.drawImage(
    image,
    box.x,
    box.y,
    box.width,
    box.height,
    0,
    0,
    canvas.width,
    canvas.height
  );

  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const weightedScores = new Map<string, number>();

  for (let index = 0; index < pixels.length; index += 4) {
    const alpha = pixels[index + 3] ?? 0;
    if (alpha < 80) {
      continue;
    }

    const pixelIndex = index / 4;
    const x = pixelIndex % canvas.width;
    const y = Math.floor(pixelIndex / canvas.width);
    const r = pixels[index] ?? 0;
    const g = pixels[index + 1] ?? 0;
    const b = pixels[index + 2] ?? 0;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const saturation = max === 0 ? 0 : (max - min) / max;

    if (max > 250 && saturation < 0.04) {
      continue;
    }

    if (r > 185 && g > 140 && b > 110 && r > g && g > b && saturation < 0.2) {
      continue;
    }

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const distanceX = Math.abs(x - centerX) / centerX;
    const distanceY = Math.abs(y - centerY) / centerY;
    const centerWeight = 1.5 - Math.min(1, distanceX * 0.8 + distanceY * 0.9);
    const chromaWeight = saturation > 0.08 ? 1.2 : 0.85;
    const pixelHex = `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
    const closest = [...colorOptions].sort(
      (left, right) => colorDistance(pixelHex, left.hex) - colorDistance(pixelHex, right.hex)
    )[0];

    if (!closest) {
      continue;
    }

    weightedScores.set(
      closest.value,
      (weightedScores.get(closest.value) ?? 0) + centerWeight * chromaWeight
    );
  }

  if (!weightedScores.size) {
    return colorOptions[0]!;
  }

  const bestColor = [...weightedScores.entries()].sort((left, right) => right[1] - left[1])[0]?.[0];
  return colorOptions.find((item) => item.value === bestColor) ?? colorOptions[0]!;
}

export async function buildGarmentPreviewSet(sourceUrl: string, crop: GarmentCropBox) {
  const [cutoutUrl, cleanedPreviewUrl, flatLayUrl] = await Promise.all([
    cropGarmentImage(sourceUrl, crop),
    framedVariant({
      sourceUrl,
      crop,
      width: 900,
      height: 1120,
      background: "#f4efe7",
      padding: 48,
      saturation: 1.05,
      contrast: 1.04
    }),
    framedVariant({
      sourceUrl,
      crop,
      width: 1024,
      height: 1280,
      background: "#f8f6f1",
      padding: 88,
      saturation: 1.03,
      contrast: 1.02
    })
  ]);

  return {
    cutoutUrl,
    cleanedPreviewUrl,
    flatLayUrl
  };
}

function wrapCanvasText(input: {
  context: CanvasRenderingContext2D;
  text: string;
  x: number;
  y: number;
  maxWidth: number;
  lineHeight: number;
  maxLines: number;
}) {
  const words = input.text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let currentLine = "";
  let consumedAllWords = true;

  for (const word of words) {
    const nextLine = currentLine ? `${currentLine} ${word}` : word;

    if (input.context.measureText(nextLine).width <= input.maxWidth) {
      currentLine = nextLine;
      continue;
    }

    if (currentLine) {
      lines.push(currentLine);
    }

    currentLine = word;

    if (lines.length === input.maxLines) {
      consumedAllWords = false;
      break;
    }
  }

  if (currentLine && lines.length < input.maxLines) {
    lines.push(currentLine);
  } else if (currentLine) {
    consumedAllWords = false;
  }

  lines.slice(0, input.maxLines).forEach((line, index) => {
    const lastLine = index === Math.min(lines.length, input.maxLines) - 1;
    const finalLine =
      !consumedAllWords && lastLine ? `${line.replace(/[.,;:!?-]*$/, "")}...` : line;
    input.context.fillText(finalLine, input.x, input.y + index * input.lineHeight, input.maxWidth);
  });
}

export async function buildGarmentShareCard(garment: {
  name: string;
  category: GarmentCategory | string;
  color: string;
  imageUrl: string | null;
  season?: string;
  pattern?: string;
  material?: string | null;
}) {
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 1200;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available.");

  context.fillStyle = "#fbf8f2";
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = "#211d19";
  context.font = "700 36px Georgia";
  context.fillText("STYLEMATE", 56, 72);

  context.font = "700 48px Georgia";
  wrapCanvasText({ context, text: garmentDisplayName(garment), x: 56, y: 148, maxWidth: 788, lineHeight: 56, maxLines: 2 });

  if (garment.imageUrl) {
    const image = await loadImage(garment.imageUrl);
    context.save();
    context.beginPath();
    context.roundRect(56, 240, 788, 700, 28);
    context.clip();
    const scale = Math.max(788 / image.width, 700 / image.height);
    const drawW = image.width * scale;
    const drawH = image.height * scale;
    context.drawImage(image, 56 + (788 - drawW) / 2, 240 + (700 - drawH) / 2, drawW, drawH);
    context.restore();
    context.strokeStyle = "#ddd4c8";
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(56, 240, 788, 700, 28);
    context.stroke();
  }

  const tags = [garment.color, garment.season, garment.pattern, garment.material].filter(Boolean) as string[];
  context.fillStyle = "#6b645c";
  context.font = "500 26px Aptos, Segoe UI, sans-serif";
  context.fillText(tags.join(" · "), 56, 1000);

  context.fillStyle = "#b0a898";
  context.font = "400 22px Aptos, Segoe UI, sans-serif";
  context.fillText("Generated by STYLEMATE", 56, 1150);

  return canvas.toDataURL("image/png");
}

export async function buildOutfitShareCard(outfit: OutfitRecommendation) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 1500;
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas is not available.");
  }

  context.fillStyle = "#fbf8f2";
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = "#211d19";
  context.font = "700 44px Georgia";
  context.fillText("STYLEMATE", 72, 88);

  context.font = "700 58px Georgia";
  wrapCanvasText({
    context,
    text: outfit.title,
    x: 72,
    y: 168,
    maxWidth: 1056,
    lineHeight: 64,
    maxLines: 2
  });

  context.fillStyle = "#6b645c";
  context.font = "500 28px Aptos, Segoe UI, sans-serif";
  wrapCanvasText({
    context,
    text: outfit.summary,
    x: 72,
    y: 256,
    maxWidth: 1056,
    lineHeight: 34,
    maxLines: 3
  });

  context.fillStyle = "#ebf2ea";
  context.roundRect(72, 322, 1056, 90, 28);
  context.fill();
  context.fillStyle = "#211d19";
  context.font = "600 30px Aptos, Segoe UI, sans-serif";
  context.fillText(`Match score ${outfit.score}/100 · ${outfit.garments.length} pieces`, 104, 378);

  const visibleGarments = outfit.garments.slice(0, 5);
  const cardWidth = visibleGarments.length >= 5 ? 188 : 220;
  const cardHeight = 280;
  const gap = 24;
  const startX = 72;
  const startY = 464;

  for (let index = 0; index < visibleGarments.length; index += 1) {
    const garment = visibleGarments[index]!;
    const image = await loadImage(garment.imageUrl ?? "");
    const x = startX + (cardWidth + gap) * index;
    const y = startY;

    context.fillStyle = "#fffdf9";
    context.strokeStyle = "#ddd4c8";
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x, y, cardWidth, cardHeight, 28);
    context.fill();
    context.stroke();

    context.save();
    context.beginPath();
    context.roundRect(x + 14, y + 14, cardWidth - 28, cardHeight - 88, 22);
    context.clip();
    context.drawImage(image, x + 14, y + 14, cardWidth - 28, cardHeight - 88);
    context.restore();

    context.fillStyle = "#211d19";
    context.font = "600 20px Aptos, Segoe UI, sans-serif";
    wrapCanvasText({
      context,
      text: garmentDisplayName(garment),
      x: x + 16,
      y: y + cardHeight - 42,
      maxWidth: cardWidth - 32,
      lineHeight: 22,
      maxLines: 2
    });
  }

  context.fillStyle = "#fffdf9";
  context.strokeStyle = "#ddd4c8";
  context.lineWidth = 2;
  context.beginPath();
  context.roundRect(72, 796, 1056, 208, 28);
  context.fill();
  context.stroke();

  context.fillStyle = "#211d19";
  context.font = "600 28px Aptos, Segoe UI, sans-serif";
  context.fillText("Stylist note", 104, 852);
  context.fillStyle = "#6b645c";
  context.font = "500 26px Aptos, Segoe UI, sans-serif";
  wrapCanvasText({
    context,
    text: outfit.stylistNote,
    x: 104,
    y: 900,
    maxWidth: 992,
    lineHeight: 32,
    maxLines: 4
  });

  context.fillStyle = "#fffdf9";
  context.strokeStyle = "#ddd4c8";
  context.beginPath();
  context.roundRect(72, 1044, 1056, 320, 28);
  context.fill();
  context.stroke();

  context.fillStyle = "#211d19";
  context.font = "600 28px Aptos, Segoe UI, sans-serif";
  context.fillText("Why it works", 104, 1100);
  context.fillStyle = "#6b645c";
  context.font = "500 26px Aptos, Segoe UI, sans-serif";
  outfit.reasons.slice(0, 3).forEach((reason, index) => {
    wrapCanvasText({
      context,
      text: `• ${reason}`,
      x: 104,
      y: 1156 + index * 64,
      maxWidth: 992,
      lineHeight: 30,
      maxLines: 2
    });
  });

  return canvas.toDataURL("image/png");
}
