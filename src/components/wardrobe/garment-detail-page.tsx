"use client";

import Image from "next/image";
import Link from "next/link";
import { Download, Share2 } from "lucide-react";
import { useState } from "react";

import { usePreferences } from "@/components/providers/preferences-provider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { buildGarmentShareCard, buildOutfitShareCard } from "@/lib/client-image";
import { garmentDisplayName, getCategoryLabel, getColorLabel, getPatternLabel, getSeasonLabel } from "@/lib/content";
import type { GarmentDetailData } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export function GarmentDetailPage({ detail }: { detail: GarmentDetailData }) {
  const { locale } = usePreferences();
  const [sharing, setSharing] = useState(false);

  async function generateCard() {
    const look = detail.relatedLooks[0];
    if (look) {
      return buildOutfitShareCard(look);
    }
    return buildGarmentShareCard(detail.garment);
  }

  async function shareGarmentCard() {
    setSharing(true);
    try {
      const dataUrl = await generateCard();
      const response = await fetch(dataUrl);
      const blob = await response.blob();
      const fileName = `${garmentDisplayName(detail.garment).replace(/\s+/g, "-").toLowerCase()}-card.png`;
      const file = new File([blob], fileName, { type: "image/png" });

      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: garmentDisplayName(detail.garment), files: [file] });
      } else {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = file.name;
        anchor.click();
        URL.revokeObjectURL(url);
      }
    } finally {
      setSharing(false);
    }
  }

  async function downloadGarmentCard() {
    setSharing(true);
    try {
      const dataUrl = await generateCard();
      const response = await fetch(dataUrl);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${garmentDisplayName(detail.garment).replace(/\s+/g, "-").toLowerCase()}-card.png`;
      anchor.click();
      URL.revokeObjectURL(url);
    } finally {
      setSharing(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <Card className="space-y-4">
        <div className="relative overflow-hidden rounded-[30px] bg-[#efe5d6]">
          <Image
            src={detail.garment.imageUrl ?? ""}
            alt={detail.garment.name}
            fill
            unoptimized
            sizes="(max-width: 1024px) 100vw, 45vw"
            className="object-cover"
          />
          <div className="aspect-[4/5] w-full" />
        </div>

        <div className="space-y-2">
          <h1 className="font-serif-display text-[42px] leading-none">{garmentDisplayName(detail.garment)}</h1>
          {detail.garment.notes ? (
            <p className="text-sm leading-6 text-[var(--muted)]">{detail.garment.notes}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          <Badge>{getCategoryLabel(locale, detail.garment.category)}</Badge>
          <Badge>{getColorLabel(locale, detail.garment.color)}</Badge>
          <Badge>{getSeasonLabel(locale, detail.garment.season)}</Badge>
          <Badge>{getPatternLabel(locale, detail.garment.pattern)}</Badge>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button translate="no" variant="secondary" onClick={shareGarmentCard} disabled={sharing}>
            <Share2 className="mr-2 h-4 w-4" />
            {sharing ? "Generating..." : "Share card"}
          </Button>
          <Button variant="ghost" onClick={downloadGarmentCard} disabled={sharing}>
            <Download className="mr-2 h-4 w-4" />
            Download card
          </Button>
        </div>
      </Card>

      <div className="space-y-6">
        <Card className="space-y-4">
          <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">Usage</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[24px] bg-[var(--surface)] p-4">
              <p className="text-sm text-[var(--muted)]">Wear count</p>
              <p className="mt-2 font-serif-display text-4xl">{detail.garment.wearCount}</p>
            </div>
            <div className="rounded-[24px] bg-[var(--surface)] p-4">
              <p className="text-sm text-[var(--muted)]">Last worn</p>
              <p className="mt-2 font-serif-display text-3xl">
                {formatDate(detail.garment.lastWornAt, "en-US")}
              </p>
            </div>
          </div>
          <div className="space-y-3">
            {detail.history.map((item) => (
              <div
                key={`${item.label}-${item.date}`}
                className="flex items-center justify-between rounded-[22px] border border-[var(--line)] bg-[var(--surface)] px-4 py-3"
              >
                <span className="text-sm">{item.label}</span>
                <span className="text-sm text-[var(--muted)]">{item.date}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">Looks</p>
            <Link href="/outfits" className={buttonStyles("secondary", "sm")}>
              View more looks
            </Link>
          </div>

          <div className="space-y-4">
            {detail.relatedLooks.map((look) => (
              <div key={look.id} className="rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-medium">{look.title}</h2>
                  {look.aiSource && look.aiSource !== "rule" ? (
                    <Badge>{look.aiSource === "qwen" ? "Qwen AI" : "OpenAI"}</Badge>
                  ) : null}
                </div>
                <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{look.summary}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
