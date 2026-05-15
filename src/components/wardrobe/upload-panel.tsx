"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { ScissorsLineDashed, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

import { usePreferences } from "@/components/providers/preferences-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  buildGarmentPreviewSet,
  defaultCropForCategory,
  estimateDominantColor,
  fileToDataUrl
} from "@/lib/client-image";
import { colorOptions, getCategoryLabel, getPatternLabel, getSeasonLabel } from "@/lib/content";
import {
  garmentCategories,
  garmentPatterns,
  seasons,
  type GarmentCategory,
  type GarmentPattern,
  type Season
} from "@/lib/domain";
import type { GarmentProcessingResult } from "@/lib/types";

function makeEnglishName(color: string, category: GarmentCategory, fallback?: string) {
  if (fallback?.trim()) {
    return fallback.trim();
  }

  if (category === "TOP") {
    return `${color} top`;
  }
  if (category === "BOTTOM") {
    return `${color} bottoms`;
  }
  if (category === "OUTERWEAR") {
    return `${color} outerwear`;
  }
  if (category === "DRESS") {
    return `${color} dress`;
  }
  if (category === "SHOES") {
    return `${color} shoes`;
  }
  return `${color} accessory`;
}

export function UploadPanel() {
  const router = useRouter();
  const { locale } = usePreferences();
  const [files, setFiles] = useState<File[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [processed, setProcessed] = useState<GarmentProcessingResult | null>(null);
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [notes, setNotes] = useState("");
  const [material, setMaterial] = useState("");
  const [category, setCategory] = useState<GarmentCategory>("TOP");
  const [pattern, setPattern] = useState<GarmentPattern>("SOLID");
  const [season, setSeason] = useState<Season>("SPRING");
  const [color, setColor] = useState<string>(colorOptions[0].value);
  const [warmth, setWarmth] = useState(3);
  const [pending, setPending] = useState(false);
  const [aiPending, setAiPending] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadPreview() {
      if (files.length !== 1) {
        setPreviewUrl(null);
        setProcessed(null);
        return;
      }

      const sourceUrl = await fileToDataUrl(files[0]!);

      if (!cancelled) {
        setPreviewUrl(sourceUrl);
        setProcessed(null);
      }
    }

    void loadPreview();

    return () => {
      cancelled = true;
    };
  }, [files]);

  async function autofillFromImage() {
    if (files.length !== 1) {
      return;
    }

    setAiPending(true);

    try {
      const sourceUrl = await fileToDataUrl(files[0]!);
      const response = await fetch("/api/ai/garment-process", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          imageUrl: sourceUrl,
          name: name || undefined,
          hint: [notes, brand, material].filter(Boolean).join(" ")
        })
      });

      const payload = (await response.json()) as GarmentProcessingResult;
      const correctedColor = await estimateDominantColor(sourceUrl, payload.extraction.crop);
      const previewSet = await buildGarmentPreviewSet(sourceUrl, payload.extraction.crop);
      const nextResult: GarmentProcessingResult = {
        ...payload,
        ...previewSet,
        metadata: {
          ...payload.metadata,
          color: correctedColor.value,
          colorHex: correctedColor.hex,
          name: makeEnglishName(correctedColor.en, payload.metadata.category, payload.metadata.name)
        }
      };

      setProcessed(nextResult);
      setName(nextResult.metadata.name);
      setCategory(nextResult.metadata.category);
      setPattern(nextResult.metadata.pattern);
      setSeason(nextResult.metadata.season);
      setColor(nextResult.metadata.color);
      setMaterial(nextResult.metadata.material ?? "");
      setWarmth(nextResult.metadata.warmth);
    } finally {
      setAiPending(false);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!files.length) {
      return;
    }

    setPending(true);

    try {
      const garments = await Promise.all(
        files.map(async (file) => {
          const sourceUrl = await fileToDataUrl(file);
          const crop =
            files.length === 1
              ? processed?.extraction.crop ?? defaultCropForCategory(category)
              : defaultCropForCategory(category);
          const detectedColor = await estimateDominantColor(sourceUrl, crop);
          const previewSet = await buildGarmentPreviewSet(sourceUrl, crop);

          return {
            name:
              files.length === 1 && name
                ? name
                : makeEnglishName(detectedColor.en, category, file.name.replace(/\.[^/.]+$/, "")),
            brand,
            notes,
            material: material || null,
            category,
            pattern,
            season,
            color: detectedColor.value,
            colorHex: detectedColor.hex,
            warmth,
            imageUrl: previewSet.flatLayUrl,
            tags: ["user upload", ...(processed?.metadata.tags ?? []), material ? material : ""].filter(Boolean)
          };
        })
      );

      await fetch("/api/garments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ garments })
      });

      setFiles([]);
      setPreviewUrl(null);
      setProcessed(null);
      setName("");
      setBrand("");
      setNotes("");
      setMaterial("");
      setCategory("TOP");
      setPattern("SOLID");
      setSeason("SPRING");
      setColor(colorOptions[0]!.value);
      setWarmth(3);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="space-y-4">
      <div>
        <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">Upload</p>
        <h3 className="mt-2 font-serif-display text-[32px] leading-none">
          Auto-fill first, refine second, save last
        </h3>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
          Upload single garment photos and let AI autofill the metadata. For full-body
          photos that contain multiple garments, please use AI Studio to split and save.
        </p>
      </div>

      <form className="grid gap-4" onSubmit={handleSubmit}>
        <label className="rounded-[24px] border border-dashed border-[var(--line)] bg-[var(--surface)] p-4 text-sm text-[var(--muted)]">
          Batch upload is supported, and mobile can capture directly. For AI autofill,
          one photo at a time works best.
          <input
            type="file"
            accept="image/*"
            multiple
            capture="environment"
            className="mt-3 block w-full text-sm"
            onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
          />
        </label>

        {previewUrl ? (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">Original</p>
              <div className="relative overflow-hidden rounded-[22px] bg-[var(--surface-strong)]">
                <Image
                  src={previewUrl}
                  alt="Upload preview"
                  fill
                  unoptimized
                  sizes="40vw"
                  className="object-cover"
                />
                <div className="aspect-[4/5] w-full" />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">
                  Focused preview
                </p>
                <Button
                  type="button"
                  translate="no"
                  variant="secondary"
                  onClick={autofillFromImage}
                  disabled={aiPending || files.length !== 1}
                >
                  <Sparkles className="mr-2 h-4 w-4" />
                  {aiPending ? "Analyzing..." : "AI Autofill"}
                </Button>
              </div>
              <div className="relative overflow-hidden rounded-[22px] bg-[var(--surface-strong)]">
                <Image
                  src={processed?.flatLayUrl ?? previewUrl}
                  alt="Focused garment preview"
                  fill
                  unoptimized
                  sizes="40vw"
                  className="object-cover"
                />
                <div className="aspect-[4/5] w-full" />
              </div>
              {processed ? (
                <div className="flex flex-wrap gap-2">
                  <Badge>{processed.metadata.name}</Badge>
                  <Badge>
                    {processed.provider === "qwen"
                      ? "Qwen Vision"
                      : processed.provider === "openai"
                        ? "OpenAI Vision"
                        : "Heuristic"}
                  </Badge>
                  <Badge>{getCategoryLabel(locale, processed.metadata.category)}</Badge>
                  <Badge>{processed.metadata.material ?? "Material TBD"}</Badge>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {processed ? (
          <div className="rounded-[22px] bg-[var(--surface-soft)] p-4 text-sm leading-6 text-[var(--foreground)]">
            <div className="flex items-center gap-2 font-medium">
              <ScissorsLineDashed className="h-4 w-4" />
              AI analysis ready
            </div>
            <p className="mt-2">{processed.extraction.note}</p>
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm outline-none"
            placeholder="Piece name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <input
            className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm outline-none"
            placeholder="Brand or source"
            value={brand}
            onChange={(event) => setBrand(event.target.value)}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm outline-none"
            placeholder="Material, e.g. Cotton / Wool"
            value={material}
            onChange={(event) => setMaterial(event.target.value)}
          />
          <label className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--muted)]">
            Warmth {warmth}
            <input
              type="range"
              min={1}
              max={5}
              value={warmth}
              onChange={(event) => setWarmth(Number(event.target.value))}
              className="mt-3 w-full"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <select
            className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm outline-none"
            value={category}
            onChange={(event) => setCategory(event.target.value as GarmentCategory)}
          >
            {garmentCategories.map((item) => (
              <option key={item} value={item}>
                {getCategoryLabel(locale, item)}
              </option>
            ))}
          </select>
          <select
            className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm outline-none"
            value={pattern}
            onChange={(event) => setPattern(event.target.value as GarmentPattern)}
          >
            {garmentPatterns.map((item) => (
              <option key={item} value={item}>
                {getPatternLabel(locale, item)}
              </option>
            ))}
          </select>
          <select
            className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm outline-none"
            value={season}
            onChange={(event) => setSeason(event.target.value as Season)}
          >
            {seasons.map((item) => (
              <option key={item} value={item}>
                {getSeasonLabel(locale, item)}
              </option>
            ))}
          </select>
        </div>

        <select
          className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm outline-none"
          value={color}
          onChange={(event) => setColor(event.target.value)}
        >
          {colorOptions.map((item) => (
            <option key={item.value} value={item.value}>
              {item.en}
            </option>
          ))}
        </select>

        <textarea
          className="min-h-24 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm outline-none"
          placeholder="Notes, for example: interview, spring, lightweight, keep the collar detail"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />

        <Button translate="no" type="submit" disabled={pending || files.length === 0}>
          {pending ? "Saving..." : `Save ${files.length} piece${files.length > 1 ? "s" : ""}`}
        </Button>
      </form>
    </Card>
  );
}
