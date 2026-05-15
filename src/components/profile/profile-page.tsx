"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import { usePreferences } from "@/components/providers/preferences-provider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { getColorLabel } from "@/lib/content";
import type { DashboardData } from "@/lib/types";
import { cn } from "@/lib/utils";

function parseKeywords(input: string) {
  return [...new Set(input.split(/[,\n]/).map((item) => item.trim()).filter(Boolean))];
}

export function ProfilePage({ data }: { data: DashboardData }) {
  const { dictionary, theme } = usePreferences();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState(data.user.name);
  const [city, setCity] = useState(data.user.city ?? "");
  const [styleKeywordsText, setStyleKeywordsText] = useState(data.user.styleKeywords.join(", "));
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const parsedKeywords = useMemo(() => parseKeywords(styleKeywordsText), [styleKeywordsText]);

  async function saveProfile() {
    setSaveMessage(null);
    setSaveError(null);

    if (!name.trim()) {
      setSaveError("Name is required.");
      return;
    }

    if (parsedKeywords.length === 0) {
      setSaveError("Add at least one style keyword.");
      return;
    }

    const response = await fetch("/api/profile", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name: name.trim(),
        city: city.trim(),
        styleKeywords: parsedKeywords
      })
    });

    if (!response.ok) {
      setSaveError("Saving failed. Check the input and try again.");
      return;
    }

    setSaveMessage("Settings updated. Recommendations will use the new preferences.");

    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="Profile"
        title={dictionary.profile.title}
        subtitle={dictionary.profile.subtitle}
      />

      <div className="grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
        <Card className="space-y-4">
          <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">
            Basics
          </p>

          <input
            className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm outline-none"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Your name"
          />

          <input
            className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm outline-none"
            value={city}
            onChange={(event) => setCity(event.target.value)}
            placeholder="City"
          />

          <textarea
            className="min-h-28 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm leading-6 outline-none"
            value={styleKeywordsText}
            onChange={(event) => setStyleKeywordsText(event.target.value)}
            placeholder="Style keywords, for example: minimal, commute, relaxed"
          />

          <div className="flex flex-wrap gap-2">
            {parsedKeywords.map((keyword) => (
              <Badge key={keyword}>{keyword}</Badge>
            ))}
          </div>

          {saveError ? (
            <div className="rounded-[20px] border border-[var(--warm)]/30 bg-[var(--danger-soft)] p-4 text-sm">
              {saveError}
            </div>
          ) : null}

          {saveMessage ? (
            <div className="rounded-[20px] bg-[var(--accent-soft)] p-4 text-sm text-[var(--foreground)]">
              {saveMessage}
            </div>
          ) : null}

          <Button translate="no" onClick={saveProfile} disabled={isPending}>
            {isPending ? "Saving..." : "Save settings"}
          </Button>
        </Card>

        <div className="space-y-4">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">
                System state
              </p>
              <Badge>{theme === "dark" ? "Dark" : "Light"}</Badge>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-[24px] bg-[var(--surface)] p-4">
                <p className="text-sm text-[var(--muted)]">Pieces</p>
                <p className="mt-2 font-serif-display text-4xl">{data.stats.totalGarments}</p>
              </div>
              <div className="rounded-[24px] bg-[var(--surface)] p-4">
                <p className="text-sm text-[var(--muted)]">Dormant</p>
                <p className="mt-2 font-serif-display text-4xl">{data.stats.dormantPieces}</p>
              </div>
              <div className="rounded-[24px] bg-[var(--surface)] p-4">
                <p className="text-sm text-[var(--muted)]">Saved</p>
                <p className="mt-2 font-serif-display text-4xl">{data.stats.savedLooks}</p>
              </div>
            </div>
          </Card>

          <Card className="space-y-4">
            <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">
              Daily color signal
            </p>
            <div className="flex flex-wrap gap-2">
              <Badge>Lucky {getColorLabel("en", data.styleSignal.luckyColor)}</Badge>
              <Badge>Avoid {getColorLabel("en", data.styleSignal.avoidColor)}</Badge>
            </div>
            <p className="text-sm leading-6 text-[var(--muted)]">{data.styleSignal.summary}</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/chat-assistant" className={cn(buttonStyles("secondary", "sm"))}>
                Open chat assistant
              </Link>
              <Link href="/manual" className={cn(buttonStyles("ghost", "sm"))}>
                Open manual
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
