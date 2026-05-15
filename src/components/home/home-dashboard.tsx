"use client";

import Image from "next/image";
import Link from "next/link";
import { Camera, MessageSquareText, Shirt } from "lucide-react";

import { usePreferences } from "@/components/providers/preferences-provider";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { GarmentTile } from "@/components/wardrobe/garment-tile";
import { getOccasionLabel } from "@/lib/content";
import type { DashboardData, OutfitRecommendation } from "@/lib/types";
import { cn } from "@/lib/utils";

function GarmentStrip({ outfit }: { outfit: OutfitRecommendation }) {
  return (
    <div
      className="grid gap-2"
      style={{
        gridTemplateColumns: `repeat(${Math.min(Math.max(outfit.garments.length, 1), 5)}, minmax(0, 1fr))`
      }}
    >
      {outfit.garments.slice(0, 5).map((garment) => (
        <div
          key={garment.id}
          className="relative overflow-hidden rounded-[18px] bg-[var(--surface-strong)]"
        >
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
      ))}
    </div>
  );
}

export function HomeDashboard({ data }: { data: DashboardData }) {
  const { dictionary, locale } = usePreferences();

  return (
    <div className="space-y-8">
      <section>
        <Card className="relative overflow-hidden p-6 md:p-8">
          <div className="absolute right-[-2rem] top-[-2rem] h-36 w-36 rounded-full bg-[rgba(196,132,93,0.14)] blur-2xl" />
          <SectionHeading
            eyebrow={dictionary.common.quickStart}
            title={dictionary.home.title}
            subtitle={dictionary.home.subtitle}
          />

          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/wardrobe" className={buttonStyles("primary")}>
              <Shirt className="mr-2 h-4 w-4" />
              {dictionary.common.upload}
            </Link>
            <Link href="/chat-assistant" className={buttonStyles("secondary")}>
              <MessageSquareText className="mr-2 h-4 w-4" />
              {dictionary.common.chatStylist}
            </Link>
            <Link href="/video-assistant" className={buttonStyles("secondary")}>
              <Camera className="mr-2 h-4 w-4" />
              {dictionary.common.videoStylist}
            </Link>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            <div className="rounded-[24px] bg-[var(--surface)] p-4">
              <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">Pieces</p>
              <p className="mt-2 font-serif-display text-4xl">{data.stats.totalGarments}</p>
            </div>
            <div className="rounded-[24px] bg-[var(--surface)] p-4">
              <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">Dormant</p>
              <p className="mt-2 font-serif-display text-4xl">{data.stats.dormantPieces}</p>
            </div>
            <div className="rounded-[24px] bg-[var(--surface)] p-4">
              <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">Saved</p>
              <p className="mt-2 font-serif-display text-4xl">{data.stats.savedLooks}</p>
            </div>
          </div>
        </Card>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <SectionHeading
            eyebrow="Today"
            title="Recommended outfits"
            subtitle="Three strong starting points for today."
          />
          <Link href="/outfits" className={cn(buttonStyles("secondary", "sm"))}>
            {dictionary.common.viewAll}
          </Link>
        </div>

        <div className="grid gap-4 xl:grid-cols-3">
          {data.todayRecommendations.map((outfit) => (
            <Card key={outfit.id} className="space-y-4">
              <div className="flex items-center justify-between">
                <Badge>{getOccasionLabel(locale, outfit.occasion)}</Badge>
                {outfit.aiSource && outfit.aiSource !== "rule" ? (
                  <Badge>{outfit.aiSource === "qwen" ? "Qwen AI" : "OpenAI"}</Badge>
                ) : null}
              </div>

              <div>
                <h3 className="font-serif-display text-[30px] leading-none">{outfit.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{outfit.summary}</p>
              </div>

              <GarmentStrip outfit={outfit} />

              <div className="space-y-2">
                {outfit.reasons.map((reason) => (
                  <p key={reason} className="text-sm leading-6 text-[var(--muted)]">
                    {reason}
                  </p>
                ))}
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <SectionHeading
            eyebrow="Wardrobe"
            title="Pieces ready for a comeback"
            subtitle="These items have been quiet for a while."
          />
          <Link href="/wardrobe" className={cn(buttonStyles("secondary", "sm"))}>
            {dictionary.nav.wardrobe}
          </Link>
        </div>

        <div className="columns-2 gap-4 lg:columns-4">
          {data.spotlight.map((garment) => (
            <GarmentTile key={garment.id} garment={garment} locale={locale} compact />
          ))}
        </div>
      </section>
    </div>
  );
}
