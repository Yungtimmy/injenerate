import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  hydrateManifest,
  manifest as builtManifest,
  manifestSchema,
  validateManifest,
  type Manifest,
} from "@/lib/manifest";
import {
  MANIFEST_OBJECT,
  readStorageObject,
  removeStorageObjects,
  storageMode,
  writeStorageObject,
} from "@/lib/trait-storage";

export type StoredImageKind = "traits" | "preview";

export function manifestFilePath(): string {
  return path.join(process.cwd(), "src", "data", "manifest.json");
}

export function traitsRoot(): string {
  return path.join(process.cwd(), "public", "traits");
}

export function previewRoot(): string {
  return path.join(process.cwd(), "public", "preview");
}

function publicImagesRoot(kind: StoredImageKind): string {
  return kind === "traits" ? traitsRoot() : previewRoot();
}

function cloneBuiltManifest(): Manifest {
  return JSON.parse(JSON.stringify(builtManifest)) as Manifest;
}

function previewRelative(file: string): string {
  return file.replace(/\.png$/i, ".webp");
}

function traitObjectPath(file: string): string {
  return `traits/${file}`;
}

function previewObjectPath(file: string): string {
  return `preview/${previewRelative(file)}`;
}

function resolveInside(root: string, relative: string): string {
  const base = path.resolve(root);
  const full = path.resolve(base, relative);
  if (full !== base && !full.startsWith(`${base}${path.sep}`)) {
    throw new Error("That file path is not allowed");
  }
  return full;
}

/** Read the manifest as-is (keeps fields the schema does not know about). */
export async function readManifestRawFromDisk(): Promise<Manifest> {
  if (storageMode() === "supabase") {
    const bytes = await readStorageObject(MANIFEST_OBJECT);
    if (!bytes) return cloneBuiltManifest();
    return JSON.parse(bytes.toString("utf8")) as Manifest;
  }
  const text = await readFile(manifestFilePath(), "utf8");
  return JSON.parse(text) as Manifest;
}

/** Read, parse and check the manifest. */
export async function readManifestFromDisk(): Promise<Manifest> {
  const raw = await readManifestRawFromDisk();
  const manifest = manifestSchema.parse(raw);
  const errors = validateManifest(manifest);
  if (errors.length > 0) throw new Error(`Invalid manifest: ${errors.join("; ")}`);
  return manifest;
}

export async function writeManifestToDisk(manifest: Manifest): Promise<void> {
  const text = `${JSON.stringify(manifest, null, 2)}\n`;
  if (storageMode() === "supabase") {
    await writeStorageObject(MANIFEST_OBJECT, Buffer.from(text, "utf8"), "application/json");
    return;
  }
  const target = manifestFilePath();
  const temp = `${target}.${process.pid}.tmp`;
  await writeFile(temp, text, "utf8");
  await rename(temp, target);
}

/** Save a trait PNG and its WebP preview. Uses cloud storage on hosted servers, local files otherwise. */
export async function writeStoredTraitImages(
  file: string,
  png: Buffer,
  webp: Buffer,
): Promise<void> {
  if (storageMode() === "supabase") {
    await writeStorageObject(traitObjectPath(file), png, "image/png");
    await writeStorageObject(previewObjectPath(file), webp, "image/webp");
    return;
  }
  const traitFile = resolveInside(traitsRoot(), file);
  const previewFile = resolveInside(previewRoot(), previewRelative(file));
  await mkdir(path.dirname(traitFile), { recursive: true });
  await writeFile(traitFile, png);
  await mkdir(path.dirname(previewFile), { recursive: true });
  await writeFile(previewFile, webp);
}

/** Remove the PNG and preview of each trait file. */
export async function deleteStoredTraitImages(files: string[]): Promise<void> {
  const list = files.filter(Boolean);
  if (list.length === 0) return;
  if (storageMode() === "supabase") {
    await removeStorageObjects(
      list.flatMap((file) => [traitObjectPath(file), previewObjectPath(file)]),
    );
    return;
  }
  for (const file of list) {
    await rm(resolveInside(traitsRoot(), file), { force: true });
    await rm(resolveInside(previewRoot(), previewRelative(file)), { force: true });
  }
}

/** Trait PNG or preview WebP bytes: cloud storage first, then files shipped with the app. */
export async function readStoredTraitImage(
  kind: StoredImageKind,
  relative: string,
): Promise<Buffer | null> {
  if (storageMode() === "supabase") {
    try {
      const bytes = await readStorageObject(`${kind}/${relative}`);
      if (bytes) return bytes;
    } catch (error) {
      console.error(error);
    }
  }
  try {
    return await readFile(resolveInside(publicImagesRoot(kind), relative));
  } catch {
    return null;
  }
}

/**
 * Make the running server use the newest manifest. Falls back to the built-in copy
 * when the catalog cannot be read (for example on a read-only host).
 */
export async function refreshManifestFromDisk(): Promise<boolean> {
  try {
    const fresh = await readManifestFromDisk();
    hydrateManifest(fresh);
    return true;
  } catch {
    return false;
  }
}

/** The manifest the server should use for validation: fresh from storage when possible. */
export async function currentManifest(): Promise<Manifest> {
  try {
    return await readManifestFromDisk();
  } catch {
    return builtManifest;
  }
}
