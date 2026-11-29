import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { artboardSpan, assetScale, manifest, type Asset } from "@/lib/manifest";
import { readPngSize } from "@/lib/png";

export const TRAITS_DIR = path.join(process.cwd(), "public", "traits");
export const PREVIEW_DIR = path.join(process.cwd(), "public", "preview");

export function traitDiskPath(file: string): string {
  return path.join(TRAITS_DIR, file);
}

export function previewDiskPath(file: string): string {
  return path.join(PREVIEW_DIR, file.replace(/\.png$/i, ".webp"));
}

export function readTraitPngSize(file: string): { width: number; height: number } {
  const bytes = readFileSync(traitDiskPath(file));
  return readPngSize(bytes);
}

function checkRelative(file: string, kind: string, id: string, errors: string[]) {
  if (file.includes("..") || path.isAbsolute(file)) {
    errors.push(`${kind} ${id} path escapes the traits root: ${file}`);
    return;
  }
  const disk = traitDiskPath(file);
  if (!existsSync(disk)) errors.push(`${kind} ${id} missing file public/traits/${file}`);
  const preview = previewDiskPath(file);
  if (!existsSync(preview)) errors.push(`${kind} ${id} missing preview public/preview/${file.replace(/\.png$/i, ".webp")}`);
}

/** Every src exists, and native width × scale equals the artboard (same for height). */
export function validateAssetFiles(assets: Asset[] = manifest.assets): string[] {
  const errors: string[] = [];
  const canvas = manifest.canvas.width;
  if (manifest.canvas.height !== canvas) errors.push("canvas is not square");

  for (const asset of assets) {
    checkRelative(asset.src, "asset", asset.id, errors);
    const disk = traitDiskPath(asset.src);
    if (!existsSync(disk)) continue;
    let size: { width: number; height: number };
    try {
      size = readTraitPngSize(asset.src);
    } catch (error) {
      errors.push(`asset ${asset.id} is not a readable png (${error instanceof Error ? error.message : "error"})`);
      continue;
    }
    const scale = assetScale(asset);
    const mappedW = artboardSpan(size.width, scale);
    const mappedH = artboardSpan(size.height, scale);
    if (Math.round(mappedW) !== canvas || Math.round(mappedH) !== canvas) {
      errors.push(
        `asset ${asset.id} native ${size.width}×${size.height} × scale ${scale} = ${mappedW}×${mappedH}, expected ${canvas}×${canvas}`,
      );
    }
  }

  for (const background of manifest.backgrounds) {
    if (background.kind !== "image" || !background.value) continue;
    checkRelative(background.value, "background", background.id, errors);
  }

  return errors;
}
