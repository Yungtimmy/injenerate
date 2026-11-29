import {
  assetById,
  categoryById,
  categories,
  type Asset,
  type Manifest,
} from "@/lib/manifest";

export type PickMap = Record<string, string | null>;

/**
 * Render order is asset.layer ?? category.layer (low = back).
 * Any category listed in another selected asset's `hides` is dropped.
 */
export function resolveRenderStack(pick: PickMap, source?: Manifest): Asset[] {
  const categoryList = source?.categories ?? categories;
  const lookup = (id: string | null | undefined): Asset | null => {
    if (!id) return null;
    if (source) return source.assets.find((asset) => asset.id === id) ?? null;
    return assetById(id);
  };
  const layerOf = (asset: Asset): number => {
    if (asset.layer != null) return asset.layer;
    const category = source
      ? source.categories.find((item) => item.id === asset.category)
      : categoryById(asset.category);
    return category?.layer ?? 0;
  };

  const picked = categoryList
    .map((category) => lookup(pick[category.id] ?? null))
    .filter((asset): asset is Asset => asset != null);

  const hidden = new Set(picked.flatMap((asset) => asset.hides ?? []));
  return picked
    .filter((asset) => !hidden.has(asset.category))
    .sort((a, b) => layerOf(a) - layerOf(b) || a.id.localeCompare(b.id));
}

export function layerNumber(asset: Asset): number {
  if (asset.layer != null) return asset.layer;
  return categoryById(asset.category)?.layer ?? 0;
}
