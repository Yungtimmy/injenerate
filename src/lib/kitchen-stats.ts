import { assetById } from "@/lib/manifest";
import { backgroundById, backgroundChoiceName } from "@/lib/backgrounds";
import { displayName } from "@/lib/format";
import type { SavedCharacter } from "@/lib/saved-store";

export type KitchenStats = {
  total: number;
  today: number;
  visitors: number;
  mostSavedMask: string;
};

export type TraitUsageRow = {
  category: string;
  name: string;
  count: number;
};

export function kitchenStats(rows: SavedCharacter[], now = new Date()): KitchenStats {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const visitors = new Set(rows.map((row) => row.visitorId));
  const maskCounts = new Map<string, number>();
  for (const row of rows) {
    const maskId = row.pick.mask;
    const label = maskId ? displayName(assetById(maskId)?.name ?? maskId) : "None";
    maskCounts.set(label, (maskCounts.get(label) ?? 0) + 1);
  }
  const mostSavedMask =
    [...maskCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? "—";
  return {
    total: rows.length,
    today: rows.filter((row) => new Date(row.updatedAt) >= start).length,
    visitors: visitors.size,
    mostSavedMask,
  };
}

export function traitUsage(rows: SavedCharacter[]): TraitUsageRow[] {
  const counts = new Map<string, TraitUsageRow>();
  const bump = (category: string, name: string) => {
    const key = `${category}:${name}`;
    const current = counts.get(key) ?? { category, name, count: 0 };
    current.count += 1;
    counts.set(key, current);
  };
  for (const row of rows) {
    for (const category of ["body", "clothing", "face", "mask"] as const) {
      const asset = assetById(row.pick[category]);
      bump(category, asset ? displayName(asset.name) : "None");
    }
    bump("background", backgroundChoiceName(row.backgroundId));
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function traitLabel(categoryId: string, assetId: string | null | undefined): string {
  if (categoryId === "background") return backgroundChoiceName(assetId ?? "");
  if (!assetId) return "None";
  const asset = assetById(assetId);
  return asset ? displayName(asset.name) : assetId;
}

export function traitThumbFile(categoryId: string, assetId: string | null | undefined): string | null {
  if (categoryId === "background") {
    const background = assetId ? backgroundById(assetId) : null;
    return background?.kind === "image" ? (background.value ?? null) : null;
  }
  const asset = assetById(assetId);
  return asset?.file ?? null;
}

export function formatSavedAt(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const startToday = new Date(now);
  startToday.setHours(0, 0, 0, 0);
  const startYesterday = new Date(startToday);
  startYesterday.setDate(startYesterday.getDate() - 1);
  const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
  if (date >= startToday) return `Today ${time}`;
  if (date >= startYesterday) return `Yesterday ${time}`;
  return date.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
}

export function characterTitle(row: SavedCharacter): string {
  return row.name?.trim() || "Untitled";
}

export function matchesKitchenSearch(
  row: SavedCharacter,
  query: string,
  category: "all" | "body" | "clothing" | "face" | "mask" | "background",
): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const haystacks: string[] = [];
  if (category === "all") {
    haystacks.push(characterTitle(row), row.source);
    for (const id of ["body", "clothing", "face", "mask"] as const) {
      haystacks.push(traitLabel(id, row.pick[id]));
    }
    haystacks.push(traitLabel("background", row.backgroundId));
  } else if (category === "background") {
    haystacks.push(traitLabel("background", row.backgroundId));
  } else {
    haystacks.push(traitLabel(category, row.pick[category]));
  }
  return haystacks.some((value) => value.toLowerCase().includes(needle));
}
