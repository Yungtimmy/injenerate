"use client";

/* Preview fallback uses the same img path as the studio. */
/* eslint-disable @next/next/no-img-element */

import { useMemo } from "react";
import { resolveRenderStack } from "@/lib/layers";
import { resolveBackground } from "@/lib/backgrounds";
import { Preview } from "@/components/Preview";
import type { SavedCharacter } from "@/lib/saved-store";

export function KitchenThumb({ row }: { row: SavedCharacter }) {
  const layers = useMemo(() => resolveRenderStack(row.pick), [row.pick]);
  const background = useMemo(() => resolveBackground(row.backgroundId), [row.backgroundId]);

  if (row.hasPreview) {
    return <img src={`/api/kitchen/preview/${row.id}`} alt="" />;
  }
  return <Preview layers={layers} background={background} compact />;
}
