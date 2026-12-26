import { z } from "zod";
import raw from "@/data/manifest.json";

/**
 * `scale` maps a file's native pixel size onto the artboard
 * (2400 × 1.5 = 3600, 1200 × 3 = 3600). It is not a draw multiplier.
 * Omitted scale means the file is already artboard-sized (scale 1).
 */
export const assetSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: z.string().min(1),
  file: z.string().min(1),
  src: z.string().min(1),
  displayOrder: z.number(),
  scale: z.number().positive().optional(),
  layer: z.number().optional(),
  group: z.string().optional(),
  variant: z.string().optional(),
  requires: z.array(z.string()).optional(),
  excludes: z.array(z.string()).optional(),
  hides: z.array(z.string()).optional(),
  rarity: z.number().optional(),
  tags: z.array(z.string()).optional(),
  tier: z.string().optional(),
  thumb: z.string().optional(),
  offset: z
    .object({
      x: z.number(),
      y: z.number(),
    })
    .optional(),
});

export const categorySchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  layer: z.number(),
  displayOrder: z.number(),
  required: z.boolean(),
  allowNone: z.boolean(),
  defaultAssetId: z.string().optional(),
});

export const backgroundSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: z.enum(["transparent", "color", "image"]),
  value: z.string().optional(),
  src: z.string().optional(),
  tier: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

export const manifestSchema = z.object({
  version: z.literal(1),
  canvas: z.object({
    width: z.number().positive(),
    height: z.number().positive(),
  }),
  notes: z.unknown().optional(),
  categories: z.array(categorySchema).min(1),
  assets: z.array(assetSchema).min(1),
  backgrounds: z.array(backgroundSchema).min(1),
});

export type Asset = z.infer<typeof assetSchema>;
export type Category = z.infer<typeof categorySchema>;
export type Background = z.infer<typeof backgroundSchema>;
export type Manifest = z.infer<typeof manifestSchema>;

export function artboardSpan(native: number, scale = 1): number {
  return native * scale;
}

/** Logical manifest rules. File bytes are checked separately in validate-files.ts. */
export function validateManifest(manifest: Manifest): string[] {
  const errors: string[] = [];
  const categoryIds = new Set<string>();
  for (const category of manifest.categories) {
    if (categoryIds.has(category.id)) errors.push(`duplicate category id: ${category.id}`);
    categoryIds.add(category.id);
  }

  const assetIds = new Set<string>();
  for (const asset of manifest.assets) {
    if (assetIds.has(asset.id)) errors.push(`duplicate asset id: ${asset.id}`);
    assetIds.add(asset.id);
  }

  for (const asset of manifest.assets) {
    if (!categoryIds.has(asset.category)) {
      errors.push(`asset ${asset.id} has unknown category ${asset.category}`);
    }
    if (asset.file !== asset.src) {
      errors.push(`asset ${asset.id} file and src differ (${asset.file} vs ${asset.src})`);
    }
    for (const hidden of asset.hides ?? []) {
      if (!categoryIds.has(hidden)) {
        errors.push(`asset ${asset.id} hides unknown category ${hidden}`);
      }
    }
    for (const excluded of asset.excludes ?? []) {
      if (!assetIds.has(excluded) && !categoryIds.has(excluded)) {
        errors.push(`asset ${asset.id} excludes unknown id ${excluded}`);
      }
    }
    for (const required of asset.requires ?? []) {
      if (!assetIds.has(required) && !categoryIds.has(required)) {
        errors.push(`asset ${asset.id} requires unknown id ${required}`);
      }
    }
  }

  const backgroundIds = new Set<string>();
  for (const background of manifest.backgrounds) {
    if (backgroundIds.has(background.id)) errors.push(`duplicate background id: ${background.id}`);
    backgroundIds.add(background.id);
    if (background.kind === "image" && !background.value) {
      errors.push(`image background ${background.id} is missing value`);
    }
    if (background.kind === "color" && !background.value) {
      errors.push(`color background ${background.id} is missing value`);
    }
    if (background.kind === "image" && background.src && background.src !== background.value) {
      errors.push(`background ${background.id} src and value differ`);
    }
  }

  if (!manifest.backgrounds.some((background) => background.kind === "transparent")) {
    errors.push("manifest is missing a transparent background");
  }

  for (const category of manifest.categories) {
    const inCategory = manifest.assets.filter((asset) => asset.category === category.id);
    // Optional categories can be empty (a fresh "Hair" category before the first upload).
    if (inCategory.length === 0 && category.required) errors.push(`category ${category.id} has no assets`);
    if (category.required && !category.defaultAssetId) {
      errors.push(`required category ${category.id} has no defaultAssetId`);
    }
    if (category.defaultAssetId) {
      const asset = manifest.assets.find((item) => item.id === category.defaultAssetId);
      if (!asset) {
        errors.push(`category ${category.id} defaultAssetId ${category.defaultAssetId} does not exist`);
      } else if (asset.category !== category.id) {
        errors.push(`category ${category.id} defaultAssetId belongs to ${asset.category}`);
      }
    }
  }

  if (manifest.canvas.width !== manifest.canvas.height) {
    errors.push("canvas must be square");
  }

  return errors;
}

function loadManifest(): Manifest {
  const manifest = manifestSchema.parse(raw);
  const errors = validateManifest(manifest);
  if (errors.length > 0) {
    throw new Error(`Invalid manifest:\n${errors.join("\n")}`);
  }
  return manifest;
}

export const manifest: Manifest = loadManifest();

export const categories: Category[] = sortCategories(manifest.categories);

let assetMap = new Map(manifest.assets.map((asset) => [asset.id, asset]));
let categoryMap = new Map(categories.map((category) => [category.id, category]));

function sortCategories(list: Category[]): Category[] {
  return [...list].sort((a, b) => a.displayOrder - b.displayOrder || a.id.localeCompare(b.id));
}

/**
 * Replace the in-memory catalog with a newer one (for example after a trait is uploaded).
 * The exported `manifest` and `categories` keep their identity so existing imports stay valid.
 */
export function hydrateManifest(next: Manifest): void {
  const parsed = manifestSchema.parse(next);
  const errors = validateManifest(parsed);
  if (errors.length > 0) throw new Error(`Invalid manifest:\n${errors.join("\n")}`);
  manifest.version = parsed.version;
  manifest.canvas = parsed.canvas;
  if (parsed.notes !== undefined) manifest.notes = parsed.notes;
  manifest.categories = parsed.categories;
  manifest.assets = parsed.assets;
  manifest.backgrounds = parsed.backgrounds;
  categories.splice(0, categories.length, ...sortCategories(parsed.categories));
  assetMap = new Map(parsed.assets.map((asset) => [asset.id, asset]));
  categoryMap = new Map(categories.map((category) => [category.id, category]));
}

export function assetById(id: string | null | undefined): Asset | null {
  if (!id) return null;
  return assetMap.get(id) ?? null;
}

export function categoryById(id: string): Category | null {
  return categoryMap.get(id) ?? null;
}

export function assetsInCategory(categoryId: string): Asset[] {
  return manifest.assets
    .filter((asset) => asset.category === categoryId)
    .sort((a, b) => a.displayOrder - b.displayOrder || a.id.localeCompare(b.id));
}

export function groupKey(asset: Asset): string {
  return asset.group || asset.id;
}

/** Arrow order. Optional categories lead with None. An ungrouped asset is its own group. */
export function groupsOf(categoryId: string): Array<string | null> {
  const category = categoryById(categoryId);
  if (!category) return [];
  const groups: string[] = [];
  for (const asset of assetsInCategory(categoryId)) {
    const key = groupKey(asset);
    if (!groups.includes(key)) groups.push(key);
  }
  return category.allowNone && !category.required ? [null, ...groups] : groups;
}

export function defaultAssetId(category: Category): string | null {
  if (category.defaultAssetId) return category.defaultAssetId;
  if (category.required) return assetsInCategory(category.id)[0]?.id ?? null;
  return null;
}

export function defaultPick(): Record<string, string | null> {
  const pick: Record<string, string | null> = {};
  for (const category of categories) {
    pick[category.id] = defaultAssetId(category);
  }
  return pick;
}

export function assetScale(asset: Asset): number {
  return asset.scale ?? 1;
}
