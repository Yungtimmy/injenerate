import { Pool } from "pg";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createServerSupabase } from "@/lib/supabase/server";
import {
  localDatabaseUrl,
  storeMode,
  supabasePublishableKey,
  supabaseSecretKey,
  supabaseUrl,
} from "@/lib/store-mode";
import type { SaveSource, ValidatedSave } from "@/lib/save-character";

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

type SavedRow = {
  id: string;
  visitor_id: string;
  combo_key: string;
  pick: Record<string, string | null> | string;
  background_id: string;
  name: string | null;
  source: SaveSource;
  preview_mime: string | null;
  preview_bytes?: Buffer | string | null;
  upload_mime: string | null;
  upload_bytes?: Buffer | string | null;
  config_hash: string;
  created_at: Date | string;
  updated_at: Date | string;
};

type UpsertResult = {
  id: string;
  source: SaveSource;
  name: string | null;
};

let pool: Pool | null = null;
let publishableClient: SupabaseClient | null = null;

function getPool(): Pool {
  const url = localDatabaseUrl();
  if (!url) throw new Error("DATABASE_URL is not set");
  if (!pool) {
    if (url.startsWith("postgresql:///") || url.startsWith("postgres:///")) {
      const database = url.replace(/^postgres(ql)?:\/\//, "").replace(/^\//, "");
      pool = new Pool({
        host: "/var/run/postgresql",
        database,
        user: process.env.USER || "ubuntu",
        max: 4,
      });
    } else {
      pool = new Pool({ connectionString: url, max: 4 });
    }
  }
  return pool;
}

function getPublishableClient(): SupabaseClient {
  const url = supabaseUrl();
  const key = supabasePublishableKey();
  if (!url || !key) throw new Error("Supabase is not configured");
  if (!publishableClient) {
    publishableClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return publishableClient;
}

async function getKitchenReadClient(): Promise<SupabaseClient> {
  const session = await createServerSupabase();
  if (session) return session;
  const url = supabaseUrl();
  const secret = supabaseSecretKey();
  if (url && secret) {
    return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  throw new Error("Kitchen session is not available");
}

function asIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function asPick(value: SavedRow["pick"]): Record<string, string | null> {
  if (typeof value === "string") return JSON.parse(value) as Record<string, string | null>;
  return value;
}

function mapRow(row: SavedRow): SavedCharacter {
  return {
    id: row.id,
    visitorId: row.visitor_id,
    comboKey: row.combo_key,
    pick: asPick(row.pick),
    backgroundId: row.background_id,
    name: row.name,
    source: row.source,
    previewMime: row.preview_mime,
    hasPreview: Boolean(row.preview_mime),
    hasUpload: Boolean(row.upload_mime),
    configHash: row.config_hash,
    createdAt: asIso(row.created_at),
    updatedAt: asIso(row.updated_at),
  };
}

function mapUpsert(input: ValidatedSave, row: UpsertResult): SavedCharacter {
  return {
    id: row.id,
    visitorId: input.visitorId,
    comboKey: input.comboKey,
    pick: input.pick,
    backgroundId: input.backgroundId,
    name: row.name,
    source: row.source,
    previewMime: input.preview?.mime ?? null,
    hasPreview: Boolean(input.preview),
    hasUpload: Boolean(input.upload),
    configHash: input.configHash,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

const LIST_COLUMNS =
  "id, visitor_id, combo_key, pick, background_id, name, source, preview_mime, upload_mime, config_hash, created_at, updated_at";

function upsertArgs(input: ValidatedSave) {
  return [
    input.visitorId,
    input.comboKey,
    JSON.stringify(input.pick),
    input.backgroundId,
    input.name,
    input.source,
    input.preview?.mime ?? null,
    input.preview?.bytes ?? null,
    input.upload?.mime ?? null,
    input.upload?.bytes ?? null,
    input.configHash,
  ];
}

export async function upsertSavedCharacter(input: ValidatedSave): Promise<SavedCharacter> {
  const mode = storeMode();
  if (mode === "off") throw new Error("Character store is not configured");
  if (mode === "postgres") return upsertPostgres(input);
  return upsertSupabase(input);
}

async function upsertPostgres(input: ValidatedSave): Promise<SavedCharacter> {
  const result = await getPool().query<UpsertResult>(
    `select id, source, name from public.upsert_saved_character($1,$2,$3::jsonb,$4,$5,$6,$7,$8,$9,$10,$11)`,
    upsertArgs(input),
  );
  return mapUpsert(input, result.rows[0]);
}

async function upsertSupabase(input: ValidatedSave): Promise<SavedCharacter> {
  const { data, error } = await getPublishableClient().rpc("upsert_saved_character", {
    p_visitor_id: input.visitorId,
    p_combo_key: input.comboKey,
    p_pick: input.pick,
    p_background_id: input.backgroundId,
    p_name: input.name,
    p_source: input.source,
    p_preview_mime: input.preview?.mime ?? null,
    p_preview_bytes: input.preview ? `\\x${input.preview.bytes.toString("hex")}` : null,
    p_upload_mime: input.upload?.mime ?? null,
    p_upload_bytes: input.upload ? `\\x${input.upload.bytes.toString("hex")}` : null,
    p_config_hash: input.configHash,
  });
  if (error) throw new Error(error.message);
  const row = (Array.isArray(data) ? data[0] : data) as UpsertResult | null;
  if (!row?.id) throw new Error("Could not save this character");
  return mapUpsert(input, row);
}

export async function listSavedCharacters(): Promise<SavedCharacter[]> {
  const mode = storeMode();
  if (mode === "off") return [];
  if (mode === "postgres") {
    const result = await getPool().query<SavedRow>(
      `select ${LIST_COLUMNS} from public.saved_characters order by updated_at desc`,
    );
    return result.rows.map(mapRow);
  }
  const { data, error } = await (await getKitchenReadClient())
    .from("saved_characters")
    .select(LIST_COLUMNS)
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return ((data ?? []) as SavedRow[]).map(mapRow);
}

export async function getSavedCharacter(id: string): Promise<SavedCharacter | null> {
  const mode = storeMode();
  if (mode === "off") return null;
  if (mode === "postgres") {
    const result = await getPool().query<SavedRow>(
      `select ${LIST_COLUMNS} from public.saved_characters where id = $1`,
      [id],
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }
  const { data, error } = await (await getKitchenReadClient())
    .from("saved_characters")
    .select(LIST_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapRow(data as SavedRow) : null;
}

export async function getSavedPreview(id: string): Promise<SavedCharacterImage | null> {
  return getSavedImage(id, "preview_mime", "preview_bytes");
}

export async function getSavedUpload(id: string): Promise<SavedCharacterImage | null> {
  return getSavedImage(id, "upload_mime", "upload_bytes");
}

async function getSavedImage(
  id: string,
  mimeColumn: "preview_mime" | "upload_mime",
  bytesColumn: "preview_bytes" | "upload_bytes",
): Promise<SavedCharacterImage | null> {
  const mode = storeMode();
  if (mode === "off") return null;
  if (mode === "postgres") {
    const result = await getPool().query<{ mime: string | null; bytes: Buffer | null }>(
      `select ${mimeColumn} as mime, ${bytesColumn} as bytes from public.saved_characters where id = $1`,
      [id],
    );
    const row = result.rows[0];
    if (!row?.mime || !row.bytes) return null;
    return { mime: row.mime, bytes: row.bytes };
  }
  const { data, error } = await (await getKitchenReadClient())
    .from("saved_characters")
    .select(`${mimeColumn}, ${bytesColumn}`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const record = data as Record<string, string | null>;
  const mime = record[mimeColumn];
  const raw = record[bytesColumn];
  if (!mime || !raw) return null;
  return { mime, bytes: decodeBytea(raw) };
}

function decodeBytea(raw: string): Buffer {
  if (raw.startsWith("\\x")) return Buffer.from(raw.slice(2), "hex");
  return Buffer.from(raw, "base64");
}

export async function currentUserIsKitchenAdmin(): Promise<boolean> {
  if (storeMode() === "postgres") {
    const email = process.env.KITCHEN_LOCAL_EMAIL?.trim();
    return Boolean(email);
  }
  if (storeMode() !== "supabase") return false;
  const supabase = await createServerSupabase();
  if (!supabase) return false;
  const { data, error } = await supabase.rpc("is_kitchen_admin");
  if (error) throw new Error(error.message);
  return data === true;
}

export async function listAdminIds(): Promise<string[]> {
  if (storeMode() === "postgres") {
    const email = process.env.KITCHEN_LOCAL_EMAIL?.trim();
    return email ? [`local:${email}`] : [];
  }
  return [];
}
