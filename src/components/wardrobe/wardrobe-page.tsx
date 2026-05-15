"use client";

import { useMemo, useState } from "react";

import { usePreferences } from "@/components/providers/preferences-provider";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { GarmentTile } from "@/components/wardrobe/garment-tile";
import { UploadPanel } from "@/components/wardrobe/upload-panel";
import {
  colorOptions,
  getCategoryLabel,
  getColorLabel,
  getSeasonLabel
} from "@/lib/content";
import { garmentCategories, seasons, type GarmentCategory, type Season } from "@/lib/domain";
import type { GarmentCardData } from "@/lib/types";
import { cn, daysSince } from "@/lib/utils";

type SortMode = "newest" | "dormant" | "wear_count" | "name";

export function WardrobePage({ garments }: { garments: GarmentCardData[] }) {
  const { dictionary, locale } = usePreferences();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<GarmentCategory | "ALL">("ALL");
  const [season, setSeason] = useState<Season | "ALL">("ALL");
  const [color, setColor] = useState<string>("ALL");
  const [dormantOnly, setDormantOnly] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>("newest");

  const filtered = useMemo(() => {
    const next = garments.filter((garment) => {
      const matchesSearch =
        !search ||
        [
          garment.name,
          garment.brand ?? "",
          garment.notes ?? "",
          garment.material ?? "",
          garment.tags.join(" ")
        ]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase());
      const matchesCategory = category === "ALL" || garment.category === category;
      const matchesSeason = season === "ALL" || garment.season === season;
      const matchesColor = color === "ALL" || garment.color === color;
      const matchesDormant = !dormantOnly || daysSince(garment.lastWornAt) > 45;

      return (
        matchesSearch &&
        matchesCategory &&
        matchesSeason &&
        matchesColor &&
        matchesDormant
      );
    });

    return [...next].sort((left, right) => {
      if (sortMode === "dormant") {
        return daysSince(right.lastWornAt) - daysSince(left.lastWornAt);
      }

      if (sortMode === "wear_count") {
        return right.wearCount - left.wearCount || left.name.localeCompare(right.name);
      }

      if (sortMode === "name") {
        return left.name.localeCompare(right.name);
      }

      return right.createdAt.localeCompare(left.createdAt);
    });
  }, [category, color, dormantOnly, garments, search, season, sortMode]);

  const dormantCount = useMemo(
    () => garments.filter((garment) => daysSince(garment.lastWornAt) > 45).length,
    [garments]
  );

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="Wardrobe"
        title={dictionary.wardrobe.title}
        subtitle={dictionary.wardrobe.subtitle}
      />

      <UploadPanel />

      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">Filter</p>
          <div className="flex flex-wrap gap-2">
            <Badge>{filtered.length} results</Badge>
            <Badge>Dormant {dormantCount}</Badge>
          </div>
        </div>

        <input
          className="w-full rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm outline-none"
          placeholder="Search names, brands, notes, materials, or tags"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={cn(
              "rounded-full border border-[var(--line)] px-3 py-1.5 text-sm transition",
              category === "ALL" ? "bg-[var(--accent)] text-white" : "bg-[var(--surface)]"
            )}
            onClick={() => setCategory("ALL")}
          >
            All
          </button>
          {garmentCategories.map((item) => (
            <button
              key={item}
              type="button"
              className={cn(
                "rounded-full border border-[var(--line)] px-3 py-1.5 text-sm transition",
                category === item ? "bg-[var(--accent)] text-white" : "bg-[var(--surface)]"
              )}
              onClick={() => setCategory(item)}
            >
              {getCategoryLabel(locale, item)}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <select
            className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm outline-none"
            value={season}
            onChange={(event) => setSeason(event.target.value as Season | "ALL")}
          >
            <option value="ALL">All seasons</option>
            {seasons.map((item) => (
              <option key={item} value={item}>
                {getSeasonLabel(locale, item)}
              </option>
            ))}
          </select>

          <select
            className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm outline-none"
            value={color}
            onChange={(event) => setColor(event.target.value)}
          >
            <option value="ALL">All colors</option>
            {colorOptions.map((item) => (
              <option key={item.value} value={item.value}>
                {getColorLabel(locale, item.value)}
              </option>
            ))}
          </select>

          <label className="flex items-center justify-between rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm">
            <span>Dormant</span>
            <input
              type="checkbox"
              checked={dormantOnly}
              onChange={(event) => setDormantOnly(event.target.checked)}
            />
          </label>

          <select
            className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm outline-none"
            value={sortMode}
            onChange={(event) => setSortMode(event.target.value as SortMode)}
          >
            <option value="newest">Newest</option>
            <option value="dormant">Dormant first</option>
            <option value="wear_count">Most worn</option>
            <option value="name">By name</option>
          </select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <Card className="space-y-3">
          <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">
            No results
          </p>
          <p className="text-sm leading-6 text-[var(--muted)]">
            No pieces match the current filters. Try relaxing the color, season, or dormant filter.
          </p>
        </Card>
      ) : (
        <div className="columns-3 gap-3 xl:columns-4">
          {filtered.map((garment) => (
            <GarmentTile key={garment.id} garment={garment} locale={locale} compact />
          ))}
        </div>
      )}
    </div>
  );
}
