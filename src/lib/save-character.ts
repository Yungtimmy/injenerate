import { z } from "zod";
import { assetById, categories, categoryById } from "@/lib/manifest";
import { isKnownBackground, UPLOAD_BACKGROUND_ID } from "@/lib/backgrounds";
import { configHash } from "@/lib/export";

export const SAVE_SOURCES = ["save", "download"] as const;
export type SaveSource = (typeof SAVE_SOURCES)[number];

export const MAX_CHARACTER_NAME = 80;
export const MAX_PREVIEW_BYTES = 400_000;
export const MAX_UPLOAD_BYTES = 1_500_000;
export const SAVE_RATE_LIMIT = 30;
export const SAVE_RATE_WINDOW_MS = 60 * 60 * 1000;

const uuidSchema = z.string().uuid();

export const saveRequestSchema = z.object({
  visitorId: uuidSchema,
  pick: z.record(z.string(), z.union([z.string().min(1), z.null()])),
  backgroundId: z.string().min(1),
  source: z.enum(SAVE_SOURCES),
  name: z.union([z.string(), z.null()]).optional(),
  preview: z
    .object({
      mime: z.enum(["image/webp", "image/png", "image/jpeg"]),
      data: z.string().min(1),
    })
    .optional(),
  upload: z
    .union([
      z.object({
        mime: z.enum(["image/webp", "image/png", "image/jpeg"]),
        data: z.string().min(1),
      }),
      z.null(),
    ])
    .optional(),
});

export type SaveRequest = z.infer<typeof saveRequestSchema>;

export type ValidatedSave = {
  visitorId: string;
  pick: Record<string, string | null>;
  backgroundId: string;
  source: SaveSource;
  name: string | null;
  comboKey: string;
  configHash: string;
  preview: { mime: string; bytes: Buffer } | null;
  upload: { mime: string; bytes: Buffer } | null;
};

export class SaveValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SaveValidationError";
  }
}

export function normalizeCharacterName(raw: unknown): string | null {
  if (raw == null) return null;
  if (typeof raw !== "string") {
    throw new SaveValidationError("Name must be text");
  }
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim();
  if (!cleaned) return null;
  if (cleaned.length > MAX_CHARACTER_NAME) {
    throw new SaveValidationError(`Name must be ${MAX_CHARACTER_NAME} characters or fewer`);
  }
  return cleaned;
}

export function comboKey(
  pick: Record<string, string | null>,
  backgroundId: string,
  uploadDigest?: string | null,
): string {
  const body = Object.keys(pick)
    .sort()
    .map((key) => `${key}:${pick[key] || "none"}`)
    .join("|");
  return `${body}|bg:${backgroundId}|up:${uploadDigest || ""}`;
}

/** A later explicit save upgrades a download row. A download never downgrades a save. */
export function nextSaveSource(existing: SaveSource | null, incoming: SaveSource): SaveSource {
  if (existing === "save" || incoming === "save") return "save";
  return "download";
}

export function decodeImagePayload(
  payload: { mime: string; data: string } | undefined,
  maxBytes: number,
  label: string,
): { mime: string; bytes: Buffer } | null {
  if (!payload) return null;
  let bytes: Buffer;
  try {
    bytes = Buffer.from(payload.data, "base64");
  } catch {
    throw new SaveValidationError(`${label} is not valid base64`);
  }
  if (bytes.length === 0) throw new SaveValidationError(`${label} is empty`);
  if (bytes.length > maxBytes) throw new SaveValidationError(`${label} is too large`);
  if (!matchesImageMagic(bytes, payload.mime)) {
    throw new SaveValidationError(`${label} does not match its image type`);
  }
  return { mime: payload.mime, bytes };
}

function matchesImageMagic(bytes: Buffer, mime: string): boolean {
  if (mime === "image/png") {
    return bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  if (mime === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mime === "image/webp") {
    return (
      bytes.length >= 12 &&
      bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
      bytes.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

export function validatePick(pick: Record<string, string | null>): Record<string, string | null> {
  const allowed = new Set(categories.map((category) => category.id));
  for (const key of Object.keys(pick)) {
    if (!allowed.has(key)) throw new SaveValidationError(`Unknown trait category: ${key}`);
  }

  const next: Record<string, string | null> = {};
  for (const category of categories) {
    if (!(category.id in pick)) {
      throw new SaveValidationError(`Missing trait category: ${category.id}`);
    }
    const value = pick[category.id];
    if (value == null) {
      if (category.required || !category.allowNone) {
        throw new SaveValidationError(`${category.label} is required`);
      }
      next[category.id] = null;
      continue;
    }
    const asset = assetById(value);
    if (!asset || asset.category !== category.id) {
      throw new SaveValidationError(`Unknown ${category.label} trait`);
    }
    next[category.id] = asset.id;
  }
  return next;
}

export function validateBackgroundId(backgroundId: string): string {
  if (backgroundId === UPLOAD_BACKGROUND_ID) return backgroundId;
  if (!isKnownBackground(backgroundId)) {
    throw new SaveValidationError("Unknown background");
  }
  return backgroundId;
}

export function validateSaveRequest(input: unknown): ValidatedSave {
  const parsed = saveRequestSchema.safeParse(input);
  if (!parsed.success) {
    throw new SaveValidationError("Save payload is invalid");
  }
  const pick = validatePick(parsed.data.pick);
  const backgroundId = validateBackgroundId(parsed.data.backgroundId);
  const name = normalizeCharacterName(parsed.data.name ?? null);
  const preview = decodeImagePayload(parsed.data.preview, MAX_PREVIEW_BYTES, "Preview");
  const upload = decodeImagePayload(parsed.data.upload ?? undefined, MAX_UPLOAD_BYTES, "Uploaded background");

  if (backgroundId === UPLOAD_BACKGROUND_ID && !upload) {
    throw new SaveValidationError("Uploaded background image is required");
  }
  if (backgroundId !== UPLOAD_BACKGROUND_ID && upload) {
    throw new SaveValidationError("Upload is only allowed with a custom background");
  }

  const uploadDigest = upload ? fingerprint(upload.bytes) : null;
  return {
    visitorId: parsed.data.visitorId,
    pick,
    backgroundId,
    source: parsed.data.source,
    name,
    comboKey: comboKey(pick, backgroundId, uploadDigest),
    configHash: configHash(pick, backgroundId),
    preview,
    upload,
  };
}

export function fingerprint(bytes: Buffer): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i += 1) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function isSaveSource(value: string): value is SaveSource {
  return value === "save" || value === "download";
}

export function categoryLabel(categoryId: string): string {
  if (categoryId === "background") return "Background";
  return categoryById(categoryId)?.label ?? categoryId;
}
