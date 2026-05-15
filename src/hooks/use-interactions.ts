"use client";

import { useEffect, useMemo, useState } from "react";

import type {
  InteractionMutationResult,
  InteractionState,
  InteractionType
} from "@/lib/types";

const emptyState: InteractionState = {
  likedOutfitIds: [],
  dislikedOutfitIds: [],
  savedOutfitIds: [],
  sharedOutfitIds: [],
  wornTodayOutfitIds: []
};

export function useInteractions() {
  const [state, setState] = useState<InteractionState>(emptyState);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadState() {
      const response = await fetch("/api/interactions", {
        cache: "no-store"
      });
      const payload = (await response.json()) as InteractionState;

      if (!cancelled) {
        setState(payload);
        setReady(true);
      }
    }

    void loadState();

    return () => {
      cancelled = true;
    };
  }, []);

  async function record(input: {
    type: InteractionType;
    outfitId?: string;
    garmentId?: string;
    garmentIds?: string[];
    toggle?: boolean;
  }) {
    const response = await fetch("/api/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(input)
    });

    const payload = (await response.json()) as InteractionMutationResult;
    setState(payload.state);
    return payload;
  }

  const helpers = useMemo(
    () => ({
      isLiked(outfitId: string) {
        return state.likedOutfitIds.includes(outfitId);
      },
      isDisliked(outfitId: string) {
        return state.dislikedOutfitIds.includes(outfitId);
      },
      isSaved(outfitId: string) {
        return state.savedOutfitIds.includes(outfitId);
      },
      isShared(outfitId: string) {
        return state.sharedOutfitIds.includes(outfitId);
      },
      isWornToday(outfitId: string) {
        return state.wornTodayOutfitIds.includes(outfitId);
      }
    }),
    [state]
  );

  return {
    state,
    ready,
    record,
    ...helpers
  };
}
