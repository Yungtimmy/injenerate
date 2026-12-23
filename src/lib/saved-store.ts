import { createHash } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import sharp from "sharp";
import { getAdminDb } from "@/lib/firebase-admin";
import { SAVE_RATE_LIMIT, SAVE_RATE_WINDOW_MS, nextSaveSource, type SaveSource, type ValidatedSave } from "@/lib/save-character";
import { storeMode } from "@/lib/store-mode";

export type SavedCharacter = {
  id: string;
  visitorId: string;
  comboKey: string;
  pick: Record<string, string | null>;
  backgroundId: string;
  name: string | null;
  source: SaveSource;
  previewMime: string | null;
  hasPreview: boolean;
  hasUpload: boolean;
  configHash: string;
  createdAt: string;
  updatedAt: string;
};

export type SavedCharacterImage = {
  mime: string;
  bytes: Buffer;
};

type SavedDoc = {
  visitorId: string;
  comboKey: string;
  pick: Record<string, string | null>;
  backgroundId: string;
  name: string | null;
  source: SaveSource;
  previewMime: string | null;
  previewBytes?: Buffer | Uint8Array | null;
  hasUpload: boolean;
  configHash: string;
  createdAt: Timestamp | Date | string;
  updatedAt: Timestamp | Date | string;
};

const CHARACTERS = "saved_characters";
const UPLOADS = "saved_character_uploads";
const RATE_LIMITS = "save_rate_limits";
const ADMINS = "admins";
const MAX_FIRESTORE_IMAGE = 700_000;

function docIdFor(visitorId: string, comboKey: string): string {
  return createHash("sha256").update(`${visitorId}|${comboKey}`).digest("hex");
}

function asIso(value: Timestamp | Date | string): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  return new Date(value).toISOString();
}

function asBytes(value: Buffer | Uint8Array | null | undefined): Buffer | null {
  if (!value) return null;
  return Buffer.isBuffer(value) ? value : Buffer.from(value);
}

function mapDoc(id: string, data: SavedDoc): SavedCharacter {
  return {
    id,
    visitorId: data.visitorId,
    comboKey: data.comboKey,
    pick: data.pick,
    backgroundId: data.backgroundId,
    name: data.name,
    source: data.source,
    previewMime: data.previewMime,
    hasPreview: Boolean(data.previewMime),
    hasUpload: Boolean(data.hasUpload),
    configHash: data.configHash,
    createdAt: asIso(data.createdAt),
    updatedAt: asIso(data.updatedAt),
  };
}

async function compressImage(
  image: { mime: string; bytes: Buffer } | null,
  maxBytes: number,
): Promise<{ mime: string; bytes: Buffer } | null> {
  if (!image) return null;
  if (image.bytes.length <= maxBytes && image.mime === "image/webp") return image;
  const bytes = await sharp(image.bytes).rotate().webp({ quality: 78 }).toBuffer();
  if (bytes.length > maxBytes) {
    const tighter = await sharp(image.bytes).rotate().resize(512, 512, { fit: "inside" }).webp({ quality: 64 }).toBuffer();
    if (tighter.length > maxBytes) throw new Error("Image is too large for Firestore");
    return { mime: "image/webp", bytes: tighter };
  }
  return { mime: "image/webp", bytes };
}

async function enforceRateLimit(visitorId: string): Promise<void> {
  const db = getAdminDb();
  const ref = db.collection(RATE_LIMITS).doc(visitorId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const now = Date.now();
    const data = snap.data() as { windowStart?: number; count?: number } | undefined;
    const windowStart = data?.windowStart ?? now;
    const count = data?.count ?? 0;
    if (now - windowStart < SAVE_RATE_WINDOW_MS) {
      if (count >= SAVE_RATE_LIMIT) throw new Error("rate limit exceeded");
      tx.set(ref, { windowStart, count: count + 1, updatedAt: FieldValue.serverTimestamp() });
      return;
    }
    tx.set(ref, { windowStart: now, count: 1, updatedAt: FieldValue.serverTimestamp() });
  });
}

export async function upsertSavedCharacter(input: ValidatedSave): Promise<SavedCharacter> {
  if (storeMode() === "off") throw new Error("Character store is not configured");
  const db = getAdminDb();
  const id = docIdFor(input.visitorId, input.comboKey);
  const ref = db.collection(CHARACTERS).doc(id);
  const preview = await compressImage(input.preview, Math.min(MAX_FIRESTORE_IMAGE, 400_000));
  const upload = await compressImage(input.upload, MAX_FIRESTORE_IMAGE);

  const existing = await ref.get();
  if (!existing.exists) await enforceRateLimit(input.visitorId);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const current = snap.data() as SavedDoc | undefined;
    const source = nextSaveSource(current?.source ?? null, input.source);
    const now = Timestamp.now();
    tx.set(
      ref,
      {
        visitorId: input.visitorId,
        comboKey: input.comboKey,
        pick: input.pick,
        backgroundId: input.backgroundId,
        name: input.name ?? current?.name ?? null,
        source,
        previewMime: preview?.mime ?? current?.previewMime ?? null,
        previewBytes: preview?.bytes ?? current?.previewBytes ?? null,
        hasUpload: Boolean(upload) || Boolean(current?.hasUpload),
        configHash: input.configHash,
        createdAt: current?.createdAt ?? now,
        updatedAt: now,
      },
      { merge: true },
    );
    if (upload) {
      tx.set(db.collection(UPLOADS).doc(id), {
        mime: upload.mime,
        bytes: upload.bytes,
        updatedAt: now,
      });
    }
  });

  const saved = await ref.get();
  return mapDoc(saved.id, saved.data() as SavedDoc);
}

export async function listSavedCharacters(): Promise<SavedCharacter[]> {
  if (storeMode() === "off") return [];
  const snap = await getAdminDb()
    .collection(CHARACTERS)
    .orderBy("updatedAt", "desc")
    .select(
      "visitorId",
      "comboKey",
      "pick",
      "backgroundId",
      "name",
      "source",
      "previewMime",
      "hasUpload",
      "configHash",
      "createdAt",
      "updatedAt",
    )
    .get();
  return snap.docs.map((doc) => mapDoc(doc.id, doc.data() as SavedDoc));
}

export async function getSavedCharacter(id: string): Promise<SavedCharacter | null> {
  if (storeMode() === "off") return null;
  const snap = await getAdminDb().collection(CHARACTERS).doc(id).get();
  if (!snap.exists) return null;
  return mapDoc(snap.id, snap.data() as SavedDoc);
}

export async function getSavedPreview(id: string): Promise<SavedCharacterImage | null> {
  if (storeMode() === "off") return null;
  const snap = await getAdminDb().collection(CHARACTERS).doc(id).get();
  const data = snap.data() as SavedDoc | undefined;
  const bytes = asBytes(data?.previewBytes);
  if (!data?.previewMime || !bytes) return null;
  return { mime: data.previewMime, bytes };
}

export async function getSavedUpload(id: string): Promise<SavedCharacterImage | null> {
  if (storeMode() === "off") return null;
  const snap = await getAdminDb().collection(UPLOADS).doc(id).get();
  const data = snap.data() as { mime?: string; bytes?: Buffer | Uint8Array } | undefined;
  const bytes = asBytes(data?.bytes);
  if (!data?.mime || !bytes) return null;
  return { mime: data.mime, bytes };
}

export async function listAdminIds(): Promise<string[]> {
  if (storeMode() !== "firebase") return [];
  const snap = await getAdminDb().collection(ADMINS).get();
  return snap.docs.map((doc) => doc.id);
}

export async function isKitchenAdmin(uid: string): Promise<boolean> {
  if (storeMode() !== "firebase") return false;
  const snap = await getAdminDb().collection(ADMINS).doc(uid).get();
  return snap.exists;
}
