"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { garmentDisplayName, getCategoryLabel, getColorLabel, getPatternLabel, getSeasonLabel } from "@/lib/content";
import type { Locale } from "@/lib/domain";
import type { GarmentCardData } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export function GarmentTile({
  garment,
  locale,
  compact = false
}: {
  garment: GarmentCardData;
  locale: Locale;
  compact?: boolean;
}) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

  async function handleDelete(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (deleting) return;
    if (!window.confirm(`Delete "${garmentDisplayName(garment)}" from your wardrobe?`)) return;

    setDeleting(true);
    try {
      const response = await fetch(`/api/garments/${garment.id}`, { method: "DELETE" });
      if (response.ok) {
        router.refresh();
      } else {
        window.alert("Failed to delete garment.");
        setDeleting(false);
      }
    } catch {
      window.alert("Failed to delete garment.");
      setDeleting(false);
    }
  }

  return (
    <Link
      href={`/wardrobe/${garment.id}`}
      className="group relative mb-4 block break-inside-avoid rounded-[28px] border border-[var(--line)] bg-[var(--card)] p-3 transition hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(40,35,30,0.12)]"
    >
      <button
        type="button"
        onClick={handleDelete}
        disabled={deleting}
        aria-label="Delete garment"
        className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[var(--muted)] opacity-0 shadow-sm backdrop-blur transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 disabled:opacity-60"
      >
        <Trash2 className="h-4 w-4" />
      </button>
      <div className="relative overflow-hidden rounded-[22px] bg-[#efe5d6]">
        <Image
          src={garment.imageUrl ?? ""}
          alt={garment.name}
          fill
          unoptimized
          sizes="(max-width: 1280px) 50vw, 25vw"
          className={compact ? "aspect-[4/4.8] w-full object-cover" : "aspect-[4/5] w-full object-cover"}
        />
        <div className={compact ? "aspect-[4/4.8] w-full" : "aspect-[4/5] w-full"} />
      </div>

      <div className="space-y-3 px-1 pt-3">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-[var(--foreground)]">{garmentDisplayName(garment)}</h3>
          <p className="text-xs text-[var(--muted)]">
            {getCategoryLabel(locale, garment.category)} · {getColorLabel(locale, garment.color)}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Badge>{getSeasonLabel(locale, garment.season)}</Badge>
          <Badge>{getPatternLabel(locale, garment.pattern)}</Badge>
        </div>

        <div className="flex items-center justify-between text-xs text-[var(--muted)]">
          <span>{garment.wearCount} wears</span>
          <span>Last {formatDate(garment.lastWornAt, "en-US")}</span>
        </div>
      </div>
    </Link>
  );
}
