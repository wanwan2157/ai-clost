"use client";

import Image from "next/image";
import { LoaderCircle, ScissorsLineDashed, Sparkles, SplitSquareVertical } from "lucide-react";
import { useEffect, useState } from "react";

import { usePreferences } from "@/components/providers/preferences-provider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { buildGarmentPreviewSet, fileToDataUrl } from "@/lib/client-image";
import {
  colorOptions,
  garmentDisplayName,
  getCategoryLabel,
  getColorLabel,
  getPatternLabel,
  getSeasonLabel
} from "@/lib/content";
import {
  garmentCategories,
  garmentPatterns,
  seasons,
  type GarmentCategory,
  type GarmentPattern,
  type Season
} from "@/lib/domain";
import type {
  GarmentCardData,
  GarmentProcessingResult
} from "@/lib/types";
import { cn } from "@/lib/utils";

type StudioTab = "intake" | "qwen-tryon";

export function AIStudio({
  wardrobe
}: {
  wardrobe: GarmentCardData[];
}) {
  const { locale } = usePreferences();
  const [activeTab, setActiveTab] = useState<StudioTab>("intake");

  const [processingFile, setProcessingFile] = useState<File | null>(null);
  const [processingName, setProcessingName] = useState("");
  const [processingHint, setProcessingHint] = useState("");
  const [processingResult, setProcessingResult] = useState<GarmentProcessingResult | null>(null);
  const [processingPending, setProcessingPending] = useState(false);
  const [savedProcessed, setSavedProcessed] = useState(false);

  type SplitPiece = {
    id: "upper" | "lower";
    category: "TOP" | "BOTTOM";
    label: string;
    previewUrl: string;
    color: string;
    colorHex: string;
    name: string;
    pattern: GarmentPattern;
    season: Season;
    material: string | null;
    warmth: number;
  };
  const [splitPending, setSplitPending] = useState(false);
  const [splitPieces, setSplitPieces] = useState<SplitPiece[]>([]);
  const [splitNote, setSplitNote] = useState("");
  const [splitSaved, setSplitSaved] = useState(false);

  // Qwen virtual try-on state
  const [qwenBodyFile, setQwenBodyFile] = useState<File | null>(null);
  const [qwenSelectedIds, setQwenSelectedIds] = useState<string[]>([]);
  const [qwenExtraPrompt, setQwenExtraPrompt] = useState("");
  const [qwenPending, setQwenPending] = useState(false);
  const [qwenResultUrl, setQwenResultUrl] = useState<string | null>(null);
  const [qwenError, setQwenError] = useState<string | null>(null);
  const [qwenElapsed, setQwenElapsed] = useState(0);

  useEffect(() => {
    if (!qwenPending) {
      setQwenElapsed(0);
      return;
    }
    const t = setInterval(() => setQwenElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [qwenPending]);

  async function runGarmentProcessing() {
    if (!processingFile) {
      return;
    }

    setProcessingPending(true);
    setSavedProcessed(false);
    setSplitPieces([]);
    setSplitNote("");
    setSplitSaved(false);

    try {
      const imageUrl = await fileToDataUrl(processingFile);

      // First try AI Smart Split — if it returns 2+ garments, prefer that.
      const splitResp = await fetch("/api/ai/garment-split", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl, hint: processingHint })
      });
      const splitResult = (await splitResp.json()) as {
        source: string;
        segments: Array<{
          id: "upper" | "lower";
          category: "TOP" | "BOTTOM";
          label: string;
          crop: { x: number; y: number; width: number; height: number };
          color: string;
          colorHex: string;
          name: string;
          pattern: string;
          season: string;
          material: string | null;
          warmth: number;
        }>;
        note: string;
      };

      if (splitResult.source === "qwen" && splitResult.segments.length >= 2) {
        const pieces = await Promise.all(
          splitResult.segments.map(async (seg) => {
            const previewSet = await buildGarmentPreviewSet(imageUrl, seg.crop);
            return {
              id: seg.id,
              category: seg.category,
              label: seg.label || (seg.category === "TOP" ? "Detected top" : "Detected bottom"),
              previewUrl: previewSet.flatLayUrl,
              color: seg.color || colorOptions[0]!.value,
              colorHex: seg.colorHex || "#1c1c1a",
              name: seg.name || `${seg.color || ""} ${seg.category === "TOP" ? "top" : "bottom"}`.trim(),
              pattern: (seg.pattern || "SOLID") as GarmentPattern,
              season: (seg.season || "SPRING") as Season,
              material: seg.material,
              warmth: seg.warmth ?? 3
            } satisfies SplitPiece;
          })
        );
        setSplitPieces(pieces);
        setSplitNote(splitResult.note || "AI detected multiple garments and split them.");
        setProcessingResult(null);
        return;
      }

      // Fallback: single garment analysis
      const response = await fetch("/api/ai/garment-process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageUrl,
          name: processingName,
          hint: processingHint
        })
      });
      const payload = (await response.json()) as GarmentProcessingResult;
      const previewSet = await buildGarmentPreviewSet(imageUrl, payload.extraction.crop);
      setProcessingResult({
        ...payload,
        ...previewSet
      });
    } finally {
      setProcessingPending(false);
    }
  }

  async function saveProcessedGarment() {
    if (!processingResult) {
      return;
    }

    await fetch("/api/garments", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        garments: [
          {
            name: processingResult.metadata.name,
            category: processingResult.metadata.category,
            color: processingResult.metadata.color,
            colorHex: processingResult.metadata.colorHex,
            pattern: processingResult.metadata.pattern,
            season: processingResult.metadata.season,
            warmth: processingResult.metadata.warmth,
            material: processingResult.metadata.material,
            imageUrl: processingResult.flatLayUrl,
            notes: "Saved from AI Studio after garment processing.",
            tags: processingResult.metadata.tags
          }
        ]
      })
    });

    setSavedProcessed(true);
  }

  async function runGarmentSplit() {
    if (!processingFile) return;
    setSplitPending(true);
    setSplitPieces([]);
    setSplitNote("");
    setSplitSaved(false);

    try {
      const imageUrl = await fileToDataUrl(processingFile);
      const response = await fetch("/api/ai/garment-split", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl, hint: processingHint })
      });
      const result = (await response.json()) as {
        source: string;
        segments: Array<{
          id: "upper" | "lower";
          category: "TOP" | "BOTTOM";
          label: string;
          crop: { x: number; y: number; width: number; height: number };
          color: string;
          colorHex: string;
          name: string;
          pattern: string;
          season: string;
          material: string | null;
          warmth: number;
        }>;
        note: string;
      };

      const pieces = await Promise.all(
        result.segments.map(async (seg) => {
          const previewSet = await buildGarmentPreviewSet(imageUrl, seg.crop);
          return {
            id: seg.id,
            category: seg.category,
            label: seg.label || (seg.category === "TOP" ? "Detected top" : "Detected bottom"),
            previewUrl: previewSet.flatLayUrl,
            color: seg.color || colorOptions[0]!.value,
            colorHex: seg.colorHex || "#1c1c1a",
            name: seg.name || `${seg.color || ""} ${seg.category === "TOP" ? "top" : "bottom"}`.trim(),
            pattern: (seg.pattern || "SOLID") as GarmentPattern,
            season: (seg.season || "SPRING") as Season,
            material: seg.material,
            warmth: seg.warmth ?? 3
          } satisfies SplitPiece;
        })
      );

      setSplitPieces(pieces);
      setSplitNote(result.note || "");
    } catch (error) {
      console.error("Garment split failed:", error);
      setSplitNote("AI split failed. Please try again.");
    } finally {
      setSplitPending(false);
    }
  }

  async function saveSplitGarments() {
    if (splitPieces.length === 0) return;
    await fetch("/api/garments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        garments: splitPieces.map((piece) => ({
          name: piece.name,
          category: piece.category,
          color: piece.color,
          colorHex: piece.colorHex,
          pattern: piece.pattern,
          season: piece.season,
          warmth: piece.warmth,
          material: piece.material,
          imageUrl: piece.previewUrl,
          notes: "Saved from AI Studio after smart split.",
          tags: ["ai split", piece.label.toLowerCase()]
        }))
      })
    });
    setSplitSaved(true);
  }

  function updateSplitPiece(index: number, patch: Partial<SplitPiece>) {
    setSplitPieces((prev) => prev.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  }

  async function runQwenTryOn() {
    if (!qwenBodyFile || qwenSelectedIds.length === 0) return;
    setQwenPending(true);
    setQwenError(null);
    setQwenResultUrl(null);
    try {
      const personImageUrl = await fileToDataUrl(qwenBodyFile);
      const selectedGarments = wardrobe.filter((g) => qwenSelectedIds.includes(g.id));
      const garmentImageUrls = selectedGarments
        .map((g) => g.imageUrl)
        .filter((u): u is string => Boolean(u));
      const garmentDescriptions = selectedGarments.map((g) =>
        `${getColorLabel(locale, g.color)} ${getCategoryLabel(locale, g.category).toLowerCase()}${g.material ? " (" + g.material + ")" : ""}`
      );

      if (garmentImageUrls.length === 0) {
        setQwenError("Selected garments have no image. Please pick garments with photos.");
        return;
      }

      const response = await fetch("/api/ai/qwen-tryon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          personImageUrl,
          garmentImageUrls,
          garmentDescriptions,
          prompt: qwenExtraPrompt.trim() || undefined
        })
      });
      const data = (await response.json()) as { imageUrl?: string; error?: string };
      if (!response.ok || !data.imageUrl) {
        throw new Error(data.error || `Request failed (${response.status})`);
      }
      setQwenResultUrl(data.imageUrl);
    } catch (error) {
      setQwenError(error instanceof Error ? error.message : "Try-on failed");
    } finally {
      setQwenPending(false);
    }
  }

  const tabs: Array<{ id: StudioTab; label: string }> = [
    { id: "intake", label: "Garment intake" },
    { id: "qwen-tryon", label: "Qwen virtual try-on" }
  ];

  return (
    <div className="space-y-8">
      <Card className="space-y-5 p-6 md:p-8">
        <SectionHeading
          eyebrow="AI Studio"
          title="AI-powered garment tools"
          subtitle="Switch between garment intake and Qwen virtual try-on."
        />
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={cn(
                "rounded-full border border-[var(--line)] px-4 py-2 text-sm transition",
                activeTab === tab.id ? "bg-[var(--accent)] text-white" : "bg-[var(--surface)] text-[var(--foreground)]"
              )}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </Card>

      {activeTab === "intake" ? (
        <Card className="space-y-4">
          <SectionHeading
            eyebrow="Garment Intake"
            title="Upload a photo and generate editable garment fields"
            subtitle="The focus here is keeping the real photo look instead of converting everything into silhouettes."
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="file"
              accept="image/*"
              className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm"
              onChange={(event) => setProcessingFile(event.target.files?.[0] ?? null)}
            />
            <input
              className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm"
              placeholder="Garment name (optional)"
              value={processingName}
              onChange={(event) => setProcessingName(event.target.value)}
            />
          </div>

          <textarea
            className="min-h-24 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm"
            placeholder="Extra hints, for example: blue striped shirt, interview, spring, lightweight."
            value={processingHint}
            onChange={(event) => setProcessingHint(event.target.value)}
          />

          <div className="flex flex-wrap gap-3">
            <Button translate="no" onClick={runGarmentProcessing} disabled={!processingFile || processingPending}>
              {processingPending ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
              Run intake
            </Button>
            <Button translate="no" variant="secondary" onClick={runGarmentSplit} disabled={!processingFile || splitPending}>
              {splitPending ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <ScissorsLineDashed className="mr-2 h-4 w-4" />}
              {splitPending ? "AI Analyzing..." : "AI Smart Split"}
            </Button>
            {processingResult ? (
              <Button translate="no" variant="secondary" onClick={saveProcessedGarment}>
                {savedProcessed ? "Saved to wardrobe" : "Save to wardrobe"}
              </Button>
            ) : null}
          </div>

          {splitPieces.length > 0 ? (
            <div className="space-y-4 rounded-[22px] bg-[var(--surface-soft)] p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-medium text-[var(--foreground)]">
                  <SplitSquareVertical className="h-4 w-4" />
                  Smart split detected {splitPieces.length} garments
                </div>
                <Button translate="no" variant="secondary" onClick={saveSplitGarments}>
                  {splitSaved ? "Saved both pieces" : "Save both to wardrobe"}
                </Button>
              </div>
              {splitNote ? (
                <p className="text-xs leading-5 text-[var(--muted)]">{splitNote}</p>
              ) : null}
              <div className="grid gap-4 sm:grid-cols-2">
                {splitPieces.map((piece, index) => (
                  <div key={piece.id} className="space-y-3">
                    <div className="relative overflow-hidden rounded-[20px] bg-[var(--surface-strong)]">
                      <Image
                        src={piece.previewUrl}
                        alt={piece.label}
                        fill
                        unoptimized
                        sizes="40vw"
                        className="object-cover"
                      />
                      <div className="aspect-[4/5] w-full" />
                    </div>
                    <div className="grid gap-2">
                      <input
                        className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm outline-none"
                        value={piece.name}
                        onChange={(e) => updateSplitPiece(index, { name: e.target.value })}
                        placeholder="Name"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm"
                          value={piece.category}
                          onChange={(e) => updateSplitPiece(index, { category: e.target.value as "TOP" | "BOTTOM" })}
                        >
                          <option value="TOP">Tops</option>
                          <option value="BOTTOM">Bottoms</option>
                        </select>
                        <select
                          className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm"
                          value={piece.color}
                          onChange={(e) => {
                            const co = colorOptions.find((o) => o.value === e.target.value);
                            updateSplitPiece(index, { color: e.target.value, colorHex: co?.hex ?? piece.colorHex });
                          }}
                        >
                          {colorOptions.map((c) => <option key={c.value} value={c.value}>{c.en}</option>)}
                        </select>
                        <select
                          className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm"
                          value={piece.pattern}
                          onChange={(e) => updateSplitPiece(index, { pattern: e.target.value as GarmentPattern })}
                        >
                          {garmentPatterns.map((p) => <option key={p} value={p}>{getPatternLabel(locale, p)}</option>)}
                        </select>
                        <select
                          className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm"
                          value={piece.season}
                          onChange={(e) => updateSplitPiece(index, { season: e.target.value as Season })}
                        >
                          {seasons.map((s) => <option key={s} value={s}>{getSeasonLabel(locale, s)}</option>)}
                        </select>
                      </div>
                      <input
                        className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm outline-none"
                        value={piece.material ?? ""}
                        onChange={(e) => updateSplitPiece(index, { material: e.target.value || null })}
                        placeholder="Material"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {processingResult ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Badge>
                  {processingResult.provider === "qwen"
                    ? "Qwen Vision"
                    : processingResult.provider === "openai"
                      ? "OpenAI Vision"
                      : "Heuristic"}
                </Badge>
                <Badge>{processingResult.metadata.name}</Badge>
                <Badge>{processingResult.metadata.material ?? "Material TBD"}</Badge>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  ["Original", processingResult.originalUrl],
                  ["Cleaned", processingResult.cleanedPreviewUrl],
                  ["Saved focus", processingResult.flatLayUrl]
                ].map(([label, src]) => (
                  <div key={String(label)} className="space-y-2">
                    <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">{label}</p>
                    <div className="relative overflow-hidden rounded-[22px] bg-[var(--surface)]">
                      <Image src={String(src)} alt={String(label)} fill unoptimized sizes="30vw" className="object-cover" />
                      <div className="aspect-[4/5] w-full" />
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <input
                  className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm outline-none"
                  value={processingResult.metadata.name}
                  onChange={(e) => setProcessingResult({ ...processingResult, metadata: { ...processingResult.metadata, name: e.target.value } })}
                  placeholder="Garment name"
                />
                <select
                  className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm outline-none"
                  value={processingResult.metadata.category}
                  onChange={(e) => setProcessingResult({ ...processingResult, metadata: { ...processingResult.metadata, category: e.target.value as GarmentCategory } })}
                >
                  {garmentCategories.map((c) => <option key={c} value={c}>{getCategoryLabel(locale, c)}</option>)}
                </select>
                <select
                  className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm outline-none"
                  value={processingResult.metadata.color}
                  onChange={(e) => {
                    const co = colorOptions.find((o) => o.value === e.target.value);
                    setProcessingResult({ ...processingResult, metadata: { ...processingResult.metadata, color: e.target.value, colorHex: co?.hex ?? processingResult.metadata.colorHex } });
                  }}
                >
                  {colorOptions.map((c) => <option key={c.value} value={c.value}>{c.en}</option>)}
                </select>
                <select
                  className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm outline-none"
                  value={processingResult.metadata.pattern}
                  onChange={(e) => setProcessingResult({ ...processingResult, metadata: { ...processingResult.metadata, pattern: e.target.value as GarmentPattern } })}
                >
                  {garmentPatterns.map((p) => <option key={p} value={p}>{getPatternLabel(locale, p)}</option>)}
                </select>
                <select
                  className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm outline-none"
                  value={processingResult.metadata.season}
                  onChange={(e) => setProcessingResult({ ...processingResult, metadata: { ...processingResult.metadata, season: e.target.value as Season } })}
                >
                  {seasons.map((s) => <option key={s} value={s}>{getSeasonLabel(locale, s)}</option>)}
                </select>
                <input
                  className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm outline-none"
                  value={processingResult.metadata.material ?? ""}
                  onChange={(e) => setProcessingResult({ ...processingResult, metadata: { ...processingResult.metadata, material: e.target.value || null } })}
                  placeholder="Material (e.g. Cotton, Wool)"
                />
              </div>

              <div className="rounded-[22px] bg-[var(--accent-soft)] p-4 text-sm leading-6 text-[var(--foreground)]">
                {processingResult.extraction.note}
              </div>
            </div>
          ) : null}
        </Card>
      ) : null}

      {activeTab === "qwen-tryon" ? (
        <Card className="space-y-4">
          <SectionHeading
            eyebrow="Qwen Virtual Try-On"
            title="Upload a full-body photo and let Qwen redress you"
            subtitle="Pick up to 3 garments from your wardrobe. Qwen image-edit will generate a new photo of you wearing them while keeping your face and pose."
          />

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <label className="block text-sm font-medium text-[var(--foreground)]">
                Your full-body photo
              </label>
              <input
                type="file"
                accept="image/*"
                className="w-full rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm"
                onChange={(e) => setQwenBodyFile(e.target.files?.[0] ?? null)}
              />
              {qwenBodyFile ? (
                <div className="relative overflow-hidden rounded-[20px] bg-[var(--surface-soft)]">
                  <Image
                    src={URL.createObjectURL(qwenBodyFile)}
                    alt="Body preview"
                    width={400}
                    height={500}
                    unoptimized
                    className="h-auto w-full object-contain"
                  />
                </div>
              ) : null}
              <textarea
                className="min-h-20 w-full rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm"
                placeholder="Optional: extra styling instructions (e.g. 'tucked in, sleeves rolled up')"
                value={qwenExtraPrompt}
                onChange={(e) => setQwenExtraPrompt(e.target.value)}
              />
              <Button
                translate="no"
                onClick={runQwenTryOn}
                disabled={!qwenBodyFile || qwenSelectedIds.length === 0 || qwenPending}
              >
                {qwenPending ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                {qwenPending ? "Generating (~30s)..." : "Generate try-on"}
              </Button>
              {qwenError ? (
                <p className="rounded-2xl bg-red-50 px-3 py-2 text-xs text-red-700">{qwenError}</p>
              ) : null}
            </div>

            <div className="space-y-3">
              <label className="block text-sm font-medium text-[var(--foreground)]">
                Pick garments ({qwenSelectedIds.length}/3 selected)
              </label>
              <div className="grid max-h-[520px] grid-cols-2 gap-3 overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3">
                {wardrobe
                  .filter((g) => g.imageUrl && ["TOP", "BOTTOM", "DRESS", "OUTERWEAR"].includes(g.category))
                  .map((garment) => {
                    const selected = qwenSelectedIds.includes(garment.id);
                    return (
                      <button
                        key={garment.id}
                        type="button"
                        onClick={() => {
                          setQwenSelectedIds((prev) => {
                            if (prev.includes(garment.id)) return prev.filter((id) => id !== garment.id);
                            if (prev.length >= 3) return prev;
                            return [...prev, garment.id];
                          });
                        }}
                        className={cn(
                          "group relative overflow-hidden rounded-2xl border transition",
                          selected
                            ? "border-[var(--accent)] ring-2 ring-[var(--accent)]"
                            : "border-[var(--line)] hover:border-[var(--accent)]"
                        )}
                      >
                        <Image
                          src={garment.imageUrl!}
                          alt={garmentDisplayName(garment)}
                          width={150}
                          height={180}
                          unoptimized
                          className="aspect-[4/5] w-full object-cover"
                        />
                        <div className="px-2 py-1 text-left">
                          <p className="truncate text-xs font-medium">{garmentDisplayName(garment)}</p>
                          <p className="text-[10px] text-[var(--muted)]">
                            {getCategoryLabel(locale, garment.category)}
                          </p>
                        </div>
                        {selected ? (
                          <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent)] text-[10px] text-white">
                            {qwenSelectedIds.indexOf(garment.id) + 1}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>

          {qwenResultUrl ? (
            <div className="space-y-3 rounded-[22px] bg-[var(--surface-soft)] p-4">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Sparkles className="h-4 w-4" />
                Generated try-on
              </div>
              <div className="relative overflow-hidden rounded-[20px] bg-white">
                <Image
                  src={qwenResultUrl}
                  alt="Qwen try-on result"
                  width={896}
                  height={1184}
                  unoptimized
                  className="h-auto w-full object-contain"
                />
              </div>
              <a
                href={qwenResultUrl}
                target="_blank"
                rel="noreferrer noopener"
                className={cn(buttonStyles("secondary"), "inline-flex w-fit")}
              >
                Open full image
              </a>
              <p className="text-xs text-[var(--muted)]">
                Note: the generated image URL is hosted on DashScope OSS and expires in ~24 hours.
              </p>
            </div>
          ) : null}
        </Card>
      ) : null}

      {qwenPending ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="mx-4 flex w-full max-w-sm flex-col items-center gap-6 rounded-3xl bg-white p-8 shadow-2xl">
            <div className="relative flex h-20 w-20 items-center justify-center">
              <svg className="absolute h-20 w-20 animate-spin" viewBox="0 0 80 80" fill="none">
                <circle cx="40" cy="40" r="35" stroke="#e5e7eb" strokeWidth="6" />
                <path
                  d="M40 5a35 35 0 0 1 35 35"
                  stroke="var(--accent, #6b8f71)"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
              </svg>
              <Sparkles className="h-7 w-7 text-[var(--accent,#6b8f71)]" style={{ animation: "pulse 2s ease-in-out infinite" }} />
            </div>
            <div className="space-y-2 text-center">
              <p className="text-base font-semibold text-gray-900">AI is generating your try-on</p>
              <p className="text-sm text-gray-500">This usually takes about 30 seconds</p>
              <p className="tabular-nums text-2xl font-bold text-[var(--accent,#6b8f71)]">{qwenElapsed}s</p>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
              <div
                className="h-full rounded-full bg-[var(--accent,#6b8f71)] transition-all duration-1000 ease-linear"
                style={{ width: `${Math.min((qwenElapsed / 35) * 100, 95)}%` }}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
