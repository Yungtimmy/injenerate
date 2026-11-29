import { TIER_RANK, cap, tierOf, type TierName } from "@/lib/format";

export function Rarity({ item }: { item: { tier?: string; tags?: string[] } | null }) {
  const tier = tierOf(item);
  if (!tier) return null;
  return (
    <span className={`rr r${TIER_RANK[tier]}`} title={cap(tier)}>
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

export function tierLabel(tier: TierName | null): string | null {
  return tier ? cap(tier) : null;
}
