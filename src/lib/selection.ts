import {
  assetById,
  assetsInCategory,
  categories,
  categoryById,
  defaultAssetId,
  defaultPick,
  groupKey,
  groupsOf,
  type Asset,
} from "@/lib/manifest";
import {
  BACKGROUND_CATEGORY_ID,
  backgroundOptions,
  cycleBackgroundId,
  defaultBackgroundId,
  isKnownBackground,
  UPLOAD_BACKGROUND_ID,
} from "@/lib/backgrounds";
import { tierOf, tierWeight } from "@/lib/format";

export const EXPORT_SIZES = [2048, 1024] as const;
export type ExportSize = (typeof EXPORT_SIZES)[number];

export function isExportSize(value: number): value is ExportSize {
  return value === 2048 || value === 1024;
}

export type StudioState = {
  pick: Record<string, string | null>;
  activeId: string;
  backgroundId: string;
  exportSize: ExportSize;
};

export type StudioAction =
  | { type: "cycle"; categoryId: string; dir: -1 | 1 }
  | { type: "set"; categoryId: string; assetId: string | null }
  | { type: "reset"; categoryId: string }
  | { type: "resetAll" }
  | { type: "active"; categoryId: string }
  | { type: "background"; backgroundId: string }
  | { type: "size"; exportSize: ExportSize }
  | { type: "randomize"; rng: () => number }
  | { type: "hydrate"; state: StudioState };

export function initialStudioState(): StudioState {
  return {
    pick: defaultPick(),
    activeId: categories[0]?.id ?? "body",
    backgroundId: defaultBackgroundId(),
    exportSize: 2048,
  };
}

function assetForGroup(categoryId: string, group: string, preferVariant: string | undefined): Asset {
  const options = assetsInCategory(categoryId).filter((asset) => groupKey(asset) === group);
  if (preferVariant) {
    const match = options.find((asset) => asset.variant && asset.variant === preferVariant);
    if (match) return match;
  }
  return options[0];
}

export function weightedPick<T>(items: Array<{ item: T; weight: number }>, rng: () => number): T {
  const total = items.reduce((sum, entry) => sum + entry.weight, 0);
  let cursor = rng() * total;
  for (const entry of items) {
    cursor -= entry.weight;
    if (cursor <= 0) return entry.item;
  }
  return items[items.length - 1].item;
}

export function randomBackgroundId(rng: () => number): string {
  const choices = backgroundOptions().filter((option) => option.kind !== "upload");
  return weightedPick(
    choices.map((option) => ({
      item: option.id,
      weight: option.kind === "image" ? tierWeight(tierOf(option)) : option.kind === "transparent" ? 4 : 3,
    })),
    rng,
  );
}

export function randomPick(rng: () => number): Record<string, string | null> {
  const pick: Record<string, string | null> = {};
  for (const category of categories) {
    const assets = assetsInCategory(category.id);
    const entries: Array<{ item: string | null; weight: number }> = assets.map((asset) => ({
      item: asset.id,
      weight: tierWeight(tierOf(asset)),
    }));
    if (category.allowNone && !category.required) {
      entries.push({ item: null, weight: 6 });
    }
    pick[category.id] = entries.length > 0 ? weightedPick(entries, rng) : null;
    if (category.required && !pick[category.id]) {
      pick[category.id] = defaultAssetId(category);
    }
  }
  return pick;
}

export function selectionReducer(state: StudioState, action: StudioAction): StudioState {
  switch (action.type) {
    case "active": {
      if (action.categoryId !== BACKGROUND_CATEGORY_ID && !categoryById(action.categoryId)) return state;
      return { ...state, activeId: action.categoryId };
    }
    case "size":
      return { ...state, exportSize: action.exportSize };
    case "background": {
      if (action.backgroundId !== UPLOAD_BACKGROUND_ID && !isKnownBackground(action.backgroundId)) return state;
      return { ...state, activeId: BACKGROUND_CATEGORY_ID, backgroundId: action.backgroundId };
    }
    case "resetAll":
      return { ...state, pick: defaultPick(), backgroundId: defaultBackgroundId() };
    case "reset": {
      if (action.categoryId === BACKGROUND_CATEGORY_ID) {
        return { ...state, backgroundId: defaultBackgroundId() };
      }
      const category = categoryById(action.categoryId);
      if (!category) return state;
      return { ...state, pick: { ...state.pick, [category.id]: defaultAssetId(category) } };
    }
    case "set": {
      if (action.categoryId === BACKGROUND_CATEGORY_ID) {
        if (!action.assetId || action.assetId === UPLOAD_BACKGROUND_ID) {
          if (action.assetId !== UPLOAD_BACKGROUND_ID) return state;
          return { ...state, activeId: BACKGROUND_CATEGORY_ID, backgroundId: UPLOAD_BACKGROUND_ID };
        }
        if (!isKnownBackground(action.assetId)) return state;
        return { ...state, activeId: BACKGROUND_CATEGORY_ID, backgroundId: action.assetId };
      }
      const category = categoryById(action.categoryId);
      if (!category) return state;
      if (action.assetId == null) {
        if (category.required || !category.allowNone) return state;
        return { ...state, pick: { ...state.pick, [category.id]: null } };
      }
      const asset = assetById(action.assetId);
      if (!asset || asset.category !== category.id) return state;
      return { ...state, pick: { ...state.pick, [category.id]: asset.id } };
    }
    case "cycle": {
      if (action.categoryId === BACKGROUND_CATEGORY_ID) {
        return {
          ...state,
          activeId: BACKGROUND_CATEGORY_ID,
          backgroundId: cycleBackgroundId(state.backgroundId, action.dir),
        };
      }
      const category = categoryById(action.categoryId);
      if (!category) return state;
      const groups = groupsOf(category.id);
      if (groups.length === 0) return state;
      const current = assetById(state.pick[category.id]);
      const currentKey = current ? groupKey(current) : null;
      let index = groups.indexOf(currentKey);
      if (index < 0) index = 0;
      const nextKey = groups[(index + action.dir + groups.length) % groups.length];
      const nextId = nextKey == null ? null : assetForGroup(category.id, nextKey, current?.variant).id;
      if (nextId == null && (category.required || !category.allowNone)) return state;
      return { ...state, activeId: category.id, pick: { ...state.pick, [category.id]: nextId } };
    }
    case "randomize":
      return { ...state, pick: randomPick(action.rng), backgroundId: randomBackgroundId(action.rng) };
    case "hydrate":
      return action.state;
    default:
      return state;
  }
}

export function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
