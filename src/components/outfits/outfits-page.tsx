"use client";

import Image from "next/image";
import Link from "next/link";
import {
  CalendarCheck2,
  Heart,
  Share2,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { usePreferences } from "@/components/providers/preferences-provider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { buildOutfitShareCard, fileToDataUrl } from "@/lib/client-image";
import { garmentDisplayName, getCategoryLabel, getColorLabel, getOccasionLabel } from "@/lib/content";
import { occasions, type Occasion } from "@/lib/domain";
import { useInteractions } from "@/hooks/use-interactions";
import type { OutfitRecommendation } from "@/lib/types";
import { cn } from "@/lib/utils";

function GarmentGrid({ outfit }: { outfit: OutfitRecommendation }) {
  return (
    <div
      className="grid gap-3"
      style={{
        gridTemplateColumns: `repeat(${Math.min(Math.max(outfit.garments.length, 1), 5)}, minmax(0, 1fr))`
      }}
    >
      {outfit.garments.slice(0, 5).map((garment) => (
        <div key={garment.id} className="space-y-2">
          <div className="relative overflow-hidden rounded-[20px] bg-[var(--surface-strong)]">
            <Image
              src={garment.imageUrl ?? ""}
              alt={garment.name}
              fill
              unoptimized
              sizes="25vw"
              className="object-cover"
            />
            <div className="aspect-square w-full" />
          </div>
          <p className="text-xs text-[var(--muted)]">{garmentDisplayName(garment)}</p>
        </div>
      ))}
    </div>
  );
}

export function OutfitsPage({
  outfits,
  activeOccasion
}: {
  outfits: OutfitRecommendation[];
  activeOccasion: Occasion;
}) {
  const { dictionary, locale } = usePreferences();
  const { isDisliked, isLiked, isSaved, isWornToday, ready, record } = useInteractions();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tryOnOutfit, setTryOnOutfit] = useState<OutfitRecommendation | null>(null);
  const [bodyPhotoUrl, setBodyPhotoUrl] = useState<string | null>(null);
  const [tryOnPending, setTryOnPending] = useState(false);
  const [tryOnElapsed, setTryOnElapsed] = useState(0);
  const [tryOnResultUrl, setTryOnResultUrl] = useState<string | null>(null);
  const [tryOnError, setTryOnError] = useState<string | null>(null);

  useEffect(() => {
    const cached = typeof window !== "undefined" ? window.localStorage.getItem("stylemate:body-photo") : null;
    if (cached) setBodyPhotoUrl(cached);
  }, []);

  useEffect(() => {
    if (!tryOnPending) {
      setTryOnElapsed(0);
      return;
    }
    const t = setInterval(() => setTryOnElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [tryOnPending]);
  const title = useMemo(
    () => `${getOccasionLabel(locale, activeOccasion)} looks`,
    [activeOccasion, locale]
  );

  async function toggleReaction(
    outfitId: string,
    type: "LIKE" | "SAVE" | "DISLIKE"
  ) {
    setBusyId(`${type}-${outfitId}`);

    try {
      await record({
        type,
        outfitId,
        toggle: true
      });
    } finally {
      setBusyId(null);
    }
  }

  async function shareOutfit(outfit: OutfitRecommendation) {
    const dataUrl = await buildOutfitShareCard(outfit);
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    const file = new File([blob], `${outfit.title.replace(/\s+/g, "-").toLowerCase()}.png`, {
      type: "image/png"
    });

    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({
        title: outfit.title,
        files: [file]
      });
    } else {
      await downloadOutfit(outfit);
    }

    await record({
      type: "SHARE",
      outfitId: outfit.id
    });
  }

  async function downloadOutfit(outfit: OutfitRecommendation) {
    const dataUrl = await buildOutfitShareCard(outfit);
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = downloadUrl;
    anchor.download = `${outfit.title.replace(/\s+/g, "-").toLowerCase()}.png`;
    anchor.click();
    URL.revokeObjectURL(downloadUrl);
  }

  function openTryOn(outfit: OutfitRecommendation) {
    setTryOnOutfit(outfit);
    setTryOnResultUrl(null);
    setTryOnError(null);
  }

  function closeTryOn() {
    if (tryOnPending) return;
    setTryOnOutfit(null);
    setTryOnResultUrl(null);
    setTryOnError(null);
  }

  async function handleBodyPhotoUpload(file: File) {
    const dataUrl = await fileToDataUrl(file);
    setBodyPhotoUrl(dataUrl);
    try {
      window.localStorage.setItem("stylemate:body-photo", dataUrl);
    } catch {
      // storage may be full; ignore
    }
  }

  async function runTryOn() {
    if (!tryOnOutfit || !bodyPhotoUrl) return;
    setTryOnPending(true);
    setTryOnError(null);
    setTryOnResultUrl(null);

    try {
      const garmentsForTryOn = tryOnOutfit.garments
        .filter((g) => ["TOP", "BOTTOM", "DRESS", "OUTERWEAR"].includes(g.category) && g.imageUrl)
        .slice(0, 3);
      const garmentImageUrls = garmentsForTryOn.map((g) => g.imageUrl!).filter(Boolean);
      const garmentDescriptions = garmentsForTryOn.map((g) =>
        `${getColorLabel(locale, g.color)} ${getCategoryLabel(locale, g.category).toLowerCase()}${g.material ? " (" + g.material + ")" : ""}`
      );

      if (!garmentImageUrls.length) {
        setTryOnError("This outfit has no compatible garments to try on.");
        return;
      }

      const response = await fetch("/api/ai/qwen-tryon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          personImageUrl: bodyPhotoUrl,
          garmentImageUrls,
          garmentDescriptions
        })
      });
      const data = (await response.json()) as { imageUrl?: string; error?: string };
      if (!response.ok || !data.imageUrl) {
        throw new Error(data.error || `Request failed (${response.status})`);
      }
      setTryOnResultUrl(data.imageUrl);
    } catch (error) {
      setTryOnError(error instanceof Error ? error.message : "Try-on failed");
    } finally {
      setTryOnPending(false);
    }
  }

  async function markAsWorn(outfit: OutfitRecommendation) {
    setBusyId(`WORE-${outfit.id}`);

    try {
      await record({
        type: "WORE",
        outfitId: outfit.id,
        garmentIds: outfit.garments.map((item) => item.id)
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="Looks"
        title={dictionary.outfits.title}
        subtitle={dictionary.outfits.subtitle}
      />

      <div className="flex flex-wrap gap-2">
        {occasions.map((occasion) => (
          <Link
            key={occasion}
            href={`/outfits?occasion=${occasion}`}
            className={cn(
              buttonStyles(activeOccasion === occasion ? "primary" : "secondary", "sm")
            )}
          >
            {getOccasionLabel(locale, occasion)}
          </Link>
        ))}
      </div>

      <Card className="space-y-3">
        <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">Mode</p>
        <p className="font-serif-display text-[34px] leading-none">{title}</p>
        <p className="text-sm leading-6 text-[var(--muted)]">
          Save, rate, wear, or share full outfit cards without horizontal scrolling.
        </p>
        <Badge>{ready ? "Interaction state synced" : "Syncing state"}</Badge>
      </Card>

      {tryOnOutfit ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={closeTryOn}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">AI Try-On</p>
                <p className="mt-1 font-serif-display text-[22px] leading-tight">{tryOnOutfit.title}</p>
              </div>
              <button
                type="button"
                onClick={closeTryOn}
                disabled={tryOnPending}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--muted)] transition hover:bg-[var(--surface-strong)] disabled:opacity-50"
                aria-label="Close try-on"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!tryOnResultUrl ? (
              <>
                <label className="space-y-2 rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-4 text-sm text-[var(--muted)]">
                  <span className="block text-xs font-medium uppercase tracking-[0.2em] text-[var(--foreground)]">
                    Your body photo
                  </span>
                  <span className="block text-xs">
                    {bodyPhotoUrl ? "Saved on this device. Upload again to replace." : "Upload a full-body photo to use as the try-on base."}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="mt-2 block w-full text-sm"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void handleBodyPhotoUpload(file);
                    }}
                  />
                </label>

                {bodyPhotoUrl ? (
                  <div className="relative overflow-hidden rounded-2xl bg-[var(--surface-strong)]">
                    <Image
                      src={bodyPhotoUrl}
                      alt="Your body photo"
                      width={400}
                      height={560}
                      unoptimized
                      className="h-auto w-full object-contain"
                    />
                  </div>
                ) : null}

                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-[0.2em] text-[var(--foreground)]">
                    Garments from this outfit
                  </p>
                  <div className="flex gap-2 overflow-x-auto">
                    {tryOnOutfit.garments
                      .filter((g) => ["TOP", "BOTTOM", "DRESS", "OUTERWEAR"].includes(g.category))
                      .slice(0, 3)
                      .map((g) => (
                        <div key={g.id} className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-[var(--surface)]">
                          <Image src={g.imageUrl ?? ""} alt={g.name} fill unoptimized sizes="80px" className="object-cover" />
                        </div>
                      ))}
                  </div>
                </div>

                {tryOnError ? (
                  <p className="rounded-2xl bg-red-50 px-3 py-2 text-xs text-red-700">{tryOnError}</p>
                ) : null}

                <Button
                  translate="no"
                  onClick={runTryOn}
                  disabled={!bodyPhotoUrl || tryOnPending}
                >
                  <Sparkles className="mr-2 h-4 w-4" />
                  Generate try-on
                </Button>
              </>
            ) : (
              <div className="space-y-3">
                <div className="relative overflow-hidden rounded-2xl bg-[var(--surface-strong)]">
                  <Image
                    src={tryOnResultUrl}
                    alt="AI try-on result"
                    width={896}
                    height={1184}
                    unoptimized
                    className="h-auto w-full object-contain"
                  />
                </div>
                <a
                  href={tryOnResultUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className={cn(buttonStyles("secondary"), "inline-flex w-fit")}
                >
                  Open full image
                </a>
                <p className="text-xs text-[var(--muted)]">
                  The generated image is hosted by DashScope and expires in ~24 hours.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {tryOnPending ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm">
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
              <Sparkles className="h-7 w-7 text-[var(--accent,#6b8f71)]" />
            </div>
            <div className="space-y-2 text-center">
              <p className="text-base font-semibold text-gray-900">AI is generating your try-on</p>
              <p className="text-sm text-gray-500">This usually takes about 30 seconds</p>
              <p className="tabular-nums text-2xl font-bold text-[var(--accent,#6b8f71)]">{tryOnElapsed}s</p>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
              <div
                className="h-full rounded-full bg-[var(--accent,#6b8f71)] transition-all duration-1000 ease-linear"
                style={{ width: `${Math.min((tryOnElapsed / 35) * 100, 95)}%` }}
              />
            </div>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-2 2xl:grid-cols-3">
        {outfits.map((outfit) => {
          const disliked = isDisliked(outfit.id);
          const liked = isLiked(outfit.id);
          const saved = isSaved(outfit.id);
          const wornToday = isWornToday(outfit.id);

          return (
            <Card key={outfit.id} className="space-y-4">
              <div className="flex items-center justify-between">
                <Badge>{getOccasionLabel(locale, outfit.occasion)}</Badge>
                {outfit.aiSource && outfit.aiSource !== "rule" ? (
                  <Badge>{outfit.aiSource === "qwen" ? "Qwen AI" : "OpenAI"}</Badge>
                ) : null}
              </div>

              <div>
                <h3 className="font-serif-display text-[34px] leading-none">{outfit.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{outfit.summary}</p>
              </div>

              {outfit.tags.length ? (
                <div className="flex flex-wrap gap-2">
                  {outfit.tags.slice(0, 4).map((tag) => (
                    <Badge key={tag}>{tag}</Badge>
                  ))}
                </div>
              ) : null}

              <GarmentGrid outfit={outfit} />

              <div className="space-y-2">
                {outfit.reasons.map((reason) => (
                  <p key={reason} className="text-sm leading-6 text-[var(--muted)]">
                    {reason}
                  </p>
                ))}
                <p className="rounded-[20px] bg-[var(--accent-soft)] p-4 text-sm leading-6 text-[var(--foreground)]">
                  {outfit.stylistNote}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button
                  translate="no"
                  variant={wornToday ? "primary" : "secondary"}
                  disabled={wornToday || busyId === `WORE-${outfit.id}`}
                  onClick={() => markAsWorn(outfit)}
                >
                  <CalendarCheck2 className="mr-2 h-4 w-4" />
                  {wornToday ? "Worn today" : "Wear today"}
                </Button>
                <Button
                  translate="no"
                  variant={saved ? "primary" : "secondary"}
                  disabled={busyId === `SAVE-${outfit.id}`}
                  onClick={() => toggleReaction(outfit.id, "SAVE")}
                >
                  <Heart className="mr-2 h-4 w-4" />
                  {saved ? "Saved" : dictionary.common.save}
                </Button>
                <Button
                  translate="no"
                  variant={liked ? "primary" : "ghost"}
                  disabled={busyId === `LIKE-${outfit.id}`}
                  onClick={() => toggleReaction(outfit.id, "LIKE")}
                >
                  <ThumbsUp className="mr-2 h-4 w-4" />
                  {liked ? "Liked" : "Like"}
                </Button>
                <Button
                  translate="no"
                  variant={disliked ? "primary" : "ghost"}
                  disabled={busyId === `DISLIKE-${outfit.id}`}
                  onClick={() => toggleReaction(outfit.id, "DISLIKE")}
                >
                  <ThumbsDown className="mr-2 h-4 w-4" />
                  {disliked ? "Disliked" : "Dislike"}
                </Button>
                <Button variant="ghost" onClick={() => shareOutfit(outfit)}>
                  <Share2 className="mr-2 h-4 w-4" />
                  {dictionary.common.share}
                </Button>
                <Button variant="ghost" onClick={() => openTryOn(outfit)}>
                  <Sparkles className="mr-2 h-4 w-4" />
                  AI try-on
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
