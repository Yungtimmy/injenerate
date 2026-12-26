import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseSecretKey, supabaseUrl } from "@/lib/store-mode";

/** Bucket that holds trait images, previews and the catalog manifest on hosted servers. */
export const TRAIT_BUCKET = "trait-assets";
export const MANIFEST_OBJECT = "catalog/manifest.json";

export type StorageMode = "supabase" | "disk";

/** Save to Supabase Storage when the server has the project URL and secret key; else local disk. */
export function storageMode(): StorageMode {
  return supabaseUrl() && supabaseSecretKey() ? "supabase" : "disk";
}

let adminClient: SupabaseClient | null = null;
let bucketPromise: Promise<void> | null = null;

/** Server-only Supabase client with the secret key (never import this in client code). */
export function traitStorageAdmin(): SupabaseClient {
  const url = supabaseUrl();
  const secret = supabaseSecretKey();
  if (!url || !secret) throw new Error("Supabase storage is not configured");
  if (!adminClient) {
    adminClient = createClient(url, secret, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return adminClient;
}

function errorText(error: unknown): string {
  if (!error) return "unknown error";
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error);
}

function isNotFound(error: unknown): boolean {
  if (!error) return false;
  const record = error as { statusCode?: number | string; status?: number; message?: string };
  const status = Number(record.statusCode ?? record.status);
  if (status === 404) return true;
  const message = errorText(error).toLowerCase();
  return message.includes("not found") || message.includes("does not exist");
}

async function ensureBucket(): Promise<void> {
  if (!bucketPromise) {
    bucketPromise = (async () => {
      const admin = traitStorageAdmin();
      const existing = await admin.storage.getBucket(TRAIT_BUCKET);
      if (!existing.error) return;
      const created = await admin.storage.createBucket(TRAIT_BUCKET, { public: true });
      if (created.error && !/already exists/i.test(errorText(created.error))) {
        throw new Error(`Could not create the ${TRAIT_BUCKET} bucket: ${errorText(created.error)}`);
      }
    })().catch((error: unknown) => {
      bucketPromise = null;
      throw error;
    });
  }
  await bucketPromise;
}

/** Read a stored object. Returns null when it does not exist. Throws for other errors. */
export async function readStorageObject(objectPath: string): Promise<Buffer | null> {
  const admin = traitStorageAdmin();
  const { data, error } = await admin.storage.from(TRAIT_BUCKET).download(objectPath);
  if (error) {
    if (isNotFound(error)) return null;
    throw new Error(`Could not read ${objectPath} from cloud storage: ${errorText(error)}`);
  }
  if (!data) return null;
  return Buffer.from(await data.arrayBuffer());
}

export async function writeStorageObject(
  objectPath: string,
  bytes: Buffer,
  contentType: string,
): Promise<void> {
  await ensureBucket();
  const admin = traitStorageAdmin();
  const { error } = await admin.storage.from(TRAIT_BUCKET).upload(objectPath, bytes, {
    upsert: true,
    contentType,
    cacheControl: "3600",
  });
  if (error) throw new Error(`Could not save ${objectPath} to cloud storage: ${errorText(error)}`);
}

export async function removeStorageObjects(objectPaths: string[]): Promise<void> {
  const paths = objectPaths.filter(Boolean);
  if (paths.length === 0) return;
  const admin = traitStorageAdmin();
  const { error } = await admin.storage.from(TRAIT_BUCKET).remove(paths);
  if (error) throw new Error(`Could not delete files from cloud storage: ${errorText(error)}`);
}
