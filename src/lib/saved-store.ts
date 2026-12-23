import { Pool } from "pg";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  localDatabaseUrl,
  storeMode,
  supabaseSecretKey,
  supabaseUrl,
} from "@/lib/store-mode";
import { nextSaveSource, type SaveSource, type ValidatedSave } from "@/lib/save-character";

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

let pool: Pool | null = null;
let adminClient: SupabaseClient | null = null;

function getPool(): Pool {
  const url = localDatabaseUrl();
  if (!url) throw new Error("DATABASE_URL is not set");
  if (!pool) {
    // postgresql:///dbname uses the local Unix socket. node-pg does not.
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

function getServiceClient(): SupabaseClient {
  const url = supabaseUrl();
  const key = supabaseSecretKey();
  if (!url || !key) throw new Error("Supabase is not configured");
  if (!adminClient) {
    adminClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return adminClient;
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

const LIST_COLUMNS =
  "id, visitor_id, combo_key, pick, background_id, name, source, preview_mime, upload_mime, config_hash, created_at, updated_at";

export async function upsertSavedCharacter(input: ValidatedSave): Promise<SavedCharacter> {
  const mode = storeMode();
  if (mode === "off") throw new Error("Character store is not configured");
  if (mode === "postgres") return upsertPostgres(input);
  return upsertSupabase(input);
}

async function upsertPostgres(input: ValidatedSave): Promise<SavedCharacter> {
  const result = await getPool().query<SavedRow>(
    `select * from public.upsert_saved_character($1,$2,$3::jsonb,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [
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
    ],
  );
  return mapRow(result.rows[0]);
}

async function upsertSupabase(input: ValidatedSave): Promise<SavedCharacter> {
  const client = getServiceClient();
  const existing = await client
    .from("saved_characters")
    .select("id, source, name, preview_mime, upload_mime")
    .eq("visitor_id", input.visitorId)
    .eq("combo_key", input.comboKey)
    .maybeSingle();
  if (existing.error) throw new Error(existing.error.message);

  const source = nextSaveSource((existing.data?.source as SaveSource | undefined) ?? null, input.source);
  const payload = {
    visitor_id: input.visitorId,
    combo_key: input.comboKey,
    pick: input.pick,
    background_id: input.backgroundId,
    name: input.name ?? existing.data?.name ?? null,
    source,
    preview_mime: input.preview?.mime ?? existing.data?.preview_mime ?? null,
    preview_bytes: input.preview ? `\\x${input.preview.bytes.toString("hex")}` : undefined,
    upload_mime: input.upload?.mime ?? existing.data?.upload_mime ?? null,
    upload_bytes: input.upload ? `\\x${input.upload.bytes.toString("hex")}` : undefined,
    config_hash: input.configHash,
    updated_at: new Date().toISOString(),
  };

  if (existing.data?.id) {
    const { data, error } = await client
      .from("saved_characters")
      .update(payload)
      .eq("id", existing.data.id)
      .select(LIST_COLUMNS)
      .single();
    if (error) throw new Error(error.message);
    return mapRow(data as SavedRow);
  }

  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const recent = await client
    .from("saved_characters")
    .select("id", { count: "exact", head: true })
    .eq("visitor_id", input.visitorId)
    .gte("updated_at", hourAgo);
  if (recent.error) throw new Error(recent.error.message);
  if ((recent.count ?? 0) >= 30) throw new Error("rate limit exceeded");

  const { data, error } = await client.from("saved_characters").insert(payload).select(LIST_COLUMNS).single();
  if (error) throw new Error(error.message);
  return mapRow(data as SavedRow);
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
  const { data, error } = await getServiceClient()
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
  const { data, error } = await getServiceClient()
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
  const { data, error } = await getServiceClient()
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

export async function listAdminIds(): Promise<string[]> {
  if (storeMode() === "postgres") {
    const email = process.env.KITCHEN_LOCAL_EMAIL?.trim();
    return email ? [`local:${email}`] : [];
  }
  if (storeMode() !== "supabase") return [];
  const { data, error } = await getServiceClient().from("admins").select("user_id");
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => String(row.user_id));
}
