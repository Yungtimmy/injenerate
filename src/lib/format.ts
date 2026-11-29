export const TIER_RANK = {
  common: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
  primordial: 5,
} as const;

export type TierName = keyof typeof TIER_RANK;

const TIER_WORDS = new Set<string>(Object.keys(TIER_RANK));

export function cap(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Tier lives in the rarity marks, not in the visible name. */
export function displayName(name: string): string {
  return name.replace(/\s*\((common|rare|epic|legendary|lengendary|primordial|primodial)\)\s*/i, "").trim();
}

export function tierOf(item: { tier?: string; tags?: string[] } | null | undefined): TierName | null {
  if (!item) return null;
  const direct = normalizeTier(item.tier);
  if (direct) return direct;
  for (const tag of item.tags ?? []) {
    const normalized = normalizeTier(tag.replace(/^rarity:/, ""));
    if (normalized) return normalized;
  }
  return null;
}

function normalizeTier(value: string | undefined): TierName | null {
  if (!value) return null;
  const token = value.toLowerCase().replace("lengendary", "legendary").replace("primodial", "primordial");
  return TIER_WORDS.has(token) ? (token as TierName) : null;
}

export function tierWeight(tier: TierName | null): number {
  switch (tier) {
    case "common":
      return 8;
    case "rare":
      return 4;
    case "epic":
      return 2;
    case "legendary":
      return 1;
    case "primordial":
      return 1;
    default:
      return 4;
  }
}

/** Standard tier words are already a variant label, so the meta line doesn't repeat them. */
export function showTierBesideVariant(variant: string | undefined, tier: TierName | null): boolean {
  if (!tier) return false;
  if (!variant) return true;
  return !/^(common|rare|epic|legendary)$/i.test(variant);
}
