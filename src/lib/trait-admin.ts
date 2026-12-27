import sharp from "sharp";
import {
  manifestSchema,
  validateManifest,
  type Asset,
  type Category,
  type Manifest,
} from "@/lib/manifest";
import { PREVIEW_EDGE } from "@/lib/paths";
import {
  deleteStoredTraitImages,
  manifestFilePath,
  readManifestRawFromDisk,
  writeManifestToDisk,
  writeStoredTraitImages,
} from "@/lib/manifest-disk";

export const MAX_TRAIT_BYTES = 15 * 1024 * 1024;
export const MIN_TRAIT_WIDTH = 256;
export const MAX_TRAIT_WIDTH = 8000;
export const MAX_TRAIT_NAME = 60;
export const MAX_CATEGORY_LABEL = 30;
export const MAX_CATEGORY_LAYER = 500;

export const TRAIT_TIERS = ["common", "rare", "epic", "legendary", "primordial"] as const;

export class TraitAdminError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TraitAdminError";
  }
}

function cleanText(value: unknown, label: string, max: number): string {
  if (typeof value !== "string") throw new TraitAdminError(`${label} is required`);
  const cleaned = value
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) throw new TraitAdminError(`${label} is required`);
  if (cleaned.length > max) throw new TraitAdminError(`${label} must be ${max} characters or fewer`);
  return cleaned;
}

function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function normalizeTier(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== "string") throw new TraitAdminError("Rarity is not valid");
  const tier = value.trim().toLowerCase();
  if (!tier || tier === "none") return null;
  if (!(TRAIT_TIERS as readonly string[]).includes(tier)) {
    throw new TraitAdminError("Rarity must be common, rare, epic, legendary, or primordial");
  }
  return tier;
}

function normalizeLayer(value: unknown): number {
  const layer = typeof value === "string" && value.trim() === "" ? Number.NaN : Number(value);
  if (!Number.isFinite(layer) || !Number.isInteger(layer)) {
    throw new TraitAdminError("Draw layer must be a whole number");
  }
  if (layer < 0 || layer > MAX_CATEGORY_LAYER) {
    throw new TraitAdminError(`Draw layer must be between 0 and ${MAX_CATEGORY_LAYER}`);
  }
  return layer;
}

type ImageInfo = { bytes: Buffer; width: number; height: number };

async function inspectPng(input: Buffer): Promise<ImageInfo> {
  if (!input || input.length === 0) throw new TraitAdminError("Choose a PNG image to upload");
  if (input.length > MAX_TRAIT_BYTES) throw new TraitAdminError("The image must be 15 MB or smaller");
  const isPng =
    input.length >= 8 &&
    input[0] === 0x89 &&
    input[1] === 0x50 &&
    input[2] === 0x4e &&
    input[3] === 0x47 &&
    input[4] === 0x0d &&
    input[5] === 0x0a &&
    input[6] === 0x1a &&
    input[7] === 0x0a;
  if (!isPng) throw new TraitAdminError("Upload a PNG image with a transparent background");
  let meta: sharp.Metadata;
  try {
    meta = await sharp(input, { limitInputPixels: 96_000_000 }).metadata();
  } catch {
    throw new TraitAdminError("That file is not a readable PNG image");
  }
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  if (meta.format !== "png" || width === 0 || height === 0) {
    throw new TraitAdminError("That file is not a readable PNG image");
  }
  if (width !== height) {
    throw new TraitAdminError(`The image must be square. This one is ${width} × ${height}.`);
  }
  if (width < MIN_TRAIT_WIDTH) {
    throw new TraitAdminError(`The image must be at least ${MIN_TRAIT_WIDTH} × ${MIN_TRAIT_WIDTH} pixels`);
  }
  if (width > MAX_TRAIT_WIDTH) {
    throw new TraitAdminError(`The image must be at most ${MAX_TRAIT_WIDTH} × ${MAX_TRAIT_WIDTH} pixels`);
  }
  return { bytes: input, width, height };
}

async function writeTraitFiles(file: string, info: ImageInfo): Promise<void> {
  const preview = await sharp(info.bytes)
    .resize(PREVIEW_EDGE, PREVIEW_EDGE, { fit: "fill" })
    .webp({ quality: 76, alphaQuality: 90, effort: 4 })
    .toBuffer();
  await writeStoredTraitImages(file, info.bytes, preview);
}

function assertValid(candidate: Manifest): void {
  const parsed = manifestSchema.parse(candidate);
  const errors = validateManifest(parsed);
  if (errors.length > 0) {
    throw new TraitAdminError(`That change would break the trait list: ${errors[0]}`);
  }
}

function findAsset(manifest: Manifest, id: string): Asset {
  const asset = manifest.assets.find((item) => item.id === id);
  if (!asset) throw new TraitAdminError("That trait no longer exists. Reload the page.");
  return asset;
}

function findCategory(manifest: Manifest, id: string): Category {
  const category = manifest.categories.find((item) => item.id === id);
  if (!category) throw new TraitAdminError("That category no longer exists. Reload the page.");
  return category;
}

export async function addCategory(input: { label: unknown; layer: unknown }): Promise<Manifest> {
  const manifest = await readManifestRawFromDisk();
  const label = cleanText(input.label, "Category name", MAX_CATEGORY_LABEL);
  const layer = normalizeLayer(input.layer);
  const id = slugify(label);
  if (!id) throw new TraitAdminError("Use letters or numbers in the category name");
  if (manifest.categories.some((category) => category.id === id)) {
    throw new TraitAdminError(`A category called "${label}" already exists`);
  }
  const displayOrder =
    Math.max(0, ...manifest.categories.map((category) => category.displayOrder ?? 0)) + 1;
  const category: Category = {
    id,
    label,
    layer,
    displayOrder,
    required: false,
    allowNone: true,
  };
  const candidate: Manifest = { ...manifest, categories: [...manifest.categories, category] };
  assertValid(candidate);
  await writeManifestToDisk(candidate);
  return candidate;
}

export async function updateCategory(
  id: string,
  input: { label?: unknown; layer?: unknown },
): Promise<Manifest> {
  const manifest = await readManifestRawFromDisk();
  const category = findCategory(manifest, id);
  if (input.label !== undefined) category.label = cleanText(input.label, "Category name", MAX_CATEGORY_LABEL);
  if (input.layer !== undefined) category.layer = normalizeLayer(input.layer);
  const candidate: Manifest = { ...manifest };
  assertValid(candidate);
  await writeManifestToDisk(candidate);
  return candidate;
}

export async function deleteCategory(id: string): Promise<Manifest> {
  const manifest = await readManifestRawFromDisk();
  const category = findCategory(manifest, id);
  if (manifest.categories.length <= 1) {
    throw new TraitAdminError("Keep at least one category");
  }
  const owned = manifest.assets.filter((asset) => asset.category === category.id);
  const remaining = manifest.assets.filter((asset) => asset.category !== category.id);
  if (remaining.length === 0) {
    throw new TraitAdminError(`Add a trait to another category before deleting ${category.label}`);
  }
  const candidate: Manifest = {
    ...manifest,
    categories: manifest.categories.filter((item) => item.id !== category.id),
    assets: remaining,
  };
  assertValid(candidate);
  await writeManifestToDisk(candidate);
  await deleteStoredTraitImages(owned.map((asset) => asset.file));
  return candidate;
}

export async function addTrait(input: {
  category: unknown;
  name: unknown;
  tier?: unknown;
  image: Buffer;
}): Promise<Manifest> {
  const manifest = await readManifestRawFromDisk();
  if (typeof input.category !== "string") throw new TraitAdminError("Pick a category for this trait");
  const category = findCategory(manifest, input.category);
  const name = cleanText(input.name, "Trait name", MAX_TRAIT_NAME);
  const lowerName = name.toLowerCase();
  if (
    manifest.assets.some(
      (asset) => asset.category === category.id && asset.name.toLowerCase() === lowerName,
    )
  ) {
    throw new TraitAdminError(`A trait called "${name}" already exists in ${category.label}`);
  }
  const tier = normalizeTier(input.tier);
  const info = await inspectPng(input.image);

  const base = slugify(name) || "trait";
  let slug = base;
  let counter = 2;
  while (
    manifest.assets.some((asset) => asset.id === `${category.id}-${slug}`) ||
    manifest.assets.some((asset) => asset.file === `${category.id}/${slug}.png`)
  ) {
    slug = `${base}-${counter}`;
    counter += 1;
  }

  const file = `${category.id}/${slug}.png`;
  const displayOrder =
    Math.max(0, ...manifest.assets.filter((asset) => asset.category === category.id).map((asset) => asset.displayOrder ?? 0)) + 1;
  const asset: Asset = {
    id: `${category.id}-${slug}`,
    name,
    category: category.id,
    file,
    src: file,
    scale: manifest.canvas.width / info.width,
    displayOrder,
  };
  if (tier) asset.tier = tier;

  const candidate: Manifest = { ...manifest, assets: [...manifest.assets, asset] };
  assertValid(candidate);
  await writeTraitFiles(file, info);
  await writeManifestToDisk(candidate);
  return candidate;
}

export async function updateTrait(
  id: string,
  input: { name?: unknown; tier?: unknown; image?: Buffer | null; move?: unknown },
): Promise<Manifest> {
  const manifest = await readManifestRawFromDisk();
  const asset = findAsset(manifest, id);

  if (input.name !== undefined) {
    const name = cleanText(input.name, "Trait name", MAX_TRAIT_NAME);
    const lowerName = name.toLowerCase();
    const clash = manifest.assets.some(
      (item) =>
        item.id !== asset.id &&
        item.category === asset.category &&
        item.name.toLowerCase() === lowerName,
    );
    if (clash) {
      const category = findCategory(manifest, asset.category);
      throw new TraitAdminError(`A trait called "${name}" already exists in ${category.label}`);
    }
    asset.name = name;
  }
  if (input.tier !== undefined) {
    const tier = normalizeTier(input.tier);
    if (tier) asset.tier = tier;
    else delete asset.tier;
  }

  let info: ImageInfo | null = null;
  if (input.image) {
    info = await inspectPng(input.image);
    asset.scale = manifest.canvas.width / info.width;
  }

  if (input.move !== undefined) {
    if (input.move !== "up" && input.move !== "down") throw new TraitAdminError("Unknown move action");
    const siblings = manifest.assets
      .filter((item) => item.category === asset.category)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.id.localeCompare(b.id));
    const index = siblings.findIndex((item) => item.id === asset.id);
    const target = index + (input.move === "up" ? -1 : 1);
    if (index >= 0 && target >= 0 && target < siblings.length) {
      const ordered = [...siblings];
      const [moved] = ordered.splice(index, 1);
      ordered.splice(target, 0, moved);
      ordered.forEach((item, position) => {
        item.displayOrder = position + 1;
      });
    }
  }

  const candidate: Manifest = { ...manifest };
  assertValid(candidate);
  if (info) await writeTraitFiles(asset.file, info);
  await writeManifestToDisk(candidate);
  return candidate;
}

export async function deleteTrait(id: string): Promise<Manifest> {
  const manifest = await readManifestRawFromDisk();
  const asset = findAsset(manifest, id);
  const category = findCategory(manifest, asset.category);
  if (category.defaultAssetId === asset.id) {
    throw new TraitAdminError(`"${asset.name}" is the default for ${category.label}. Pick another default before deleting it.`);
  }
  const siblings = manifest.assets.filter((item) => item.category === asset.category);
  if (siblings.length <= 1) {
    throw new TraitAdminError(`${category.label} needs at least one trait. Add another one before deleting this one.`);
  }
  const candidate: Manifest = {
    ...manifest,
    assets: manifest.assets.filter((item) => item.id !== asset.id),
  };
  assertValid(candidate);
  await writeManifestToDisk(candidate);
  await deleteStoredTraitImages([asset.file]);
  return candidate;
}

export function manifestOnDisk(): string {
  return manifestFilePath();
}
