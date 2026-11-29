import type { ExportSize } from "@/lib/selection";
import { EXPORT_SIZES } from "@/lib/selection";

export { EXPORT_SIZES };
export type { ExportSize };

/**
 * Deterministic fingerprint: sorted `category:assetId` plus background.
 * FNV-1a, 8 hex chars. Same inputs always name the same file.
 */
export function configHash(pick: Record<string, string | null>, backgroundId: string): string {
  const body = Object.keys(pick)
    .sort()
    .map((key) => `${key}:${pick[key] || "none"}`)
    .join("|");
  const source = `${body}|bg:${backgroundId || "image"}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < source.length; i += 1) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function exportFilename(pick: Record<string, string | null>, backgroundId: string): string {
  return `injenerate-${configHash(pick, backgroundId)}.png`;
}
