import { createClient } from "@supabase/supabase-js";
import type { Manifest } from "@/lib/manifest";
import { getPgPool } from "@/lib/saved-store";
import { storeMode, supabaseSecretKey, supabaseUrl } from "@/lib/store-mode";

export type CatalogSyncResult = {
  synced: boolean;
  warning: string | null;
};

/**
 * Keep the database trait catalog aligned with the manifest after a trait upload.
 * The save trigger checks picks against trait_categories and trait_assets, so
 * new traits must exist there too or saving a character that uses them fails.
 */
export async function syncCatalog(manifest: Manifest): Promise<CatalogSyncResult> {
  const mode = storeMode();
  if (mode === "off") return { synced: true, warning: null };

  if (mode === "postgres") {
    try {
      const pool = getPgPool();
      const categoryIds = manifest.categories.map((category) => category.id);
      const assetIds = manifest.assets.map((asset) => asset.id);
      for (const category of manifest.categories) {
        await pool.query(
          `insert into public.trait_categories (id, required, allow_none)
           values ($1, $2, $3)
           on conflict (id) do update set required = excluded.required, allow_none = excluded.allow_none`,
          [category.id, category.required, category.allowNone],
        );
      }
      for (const asset of manifest.assets) {
        await pool.query(
          `insert into public.trait_assets (id, category_id)
           values ($1, $2)
           on conflict (id) do update set category_id = excluded.category_id`,
          [asset.id, asset.category],
        );
      }
      await pool.query(`delete from public.trait_assets where id <> all($1::text[])`, [assetIds]);
      await pool.query(`delete from public.trait_categories where id <> all($1::text[])`, [categoryIds]);
      return { synced: true, warning: null };
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      return {
        synced: false,
        warning: `The trait files were saved, but the local database catalog did not update (${message}). Saving characters with the new traits can fail until the catalog is synced.`,
      };
    }
  }

  const url = supabaseUrl();
  const secret = supabaseSecretKey();
  if (!url || !secret) {
    return {
      synced: false,
      warning:
        "The trait files were saved, but the hosted database catalog was not updated. Set SUPABASE_SECRET_KEY on the server so trait uploads can sync it. Until then, saving characters that use the new traits can fail.",
    };
  }

  try {
    const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
    const categories = manifest.categories.map((category) => ({
      id: category.id,
      required: category.required,
      allow_none: category.allowNone,
    }));
    const assets = manifest.assets.map((asset) => ({ id: asset.id, category_id: asset.category }));

    const categoryUpsert = await admin.from("trait_categories").upsert(categories, { onConflict: "id" });
    if (categoryUpsert.error) throw new Error(categoryUpsert.error.message);
    const assetUpsert = await admin.from("trait_assets").upsert(assets, { onConflict: "id" });
    if (assetUpsert.error) throw new Error(assetUpsert.error.message);

    const assetList = `(${assets.map((asset) => `"${asset.id}"`).join(",")})`;
    const categoryList = `(${categories.map((category) => `"${category.id}"`).join(",")})`;
    const assetDelete = await admin.from("trait_assets").delete().not("id", "in", assetList);
    if (assetDelete.error) throw new Error(assetDelete.error.message);
    const categoryDelete = await admin.from("trait_categories").delete().not("id", "in", categoryList);
    if (categoryDelete.error) throw new Error(categoryDelete.error.message);
    return { synced: true, warning: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return {
      synced: false,
      warning: `The trait files were saved, but the hosted database catalog did not update (${message}). Saving characters with the new traits can fail until the catalog is synced.`,
    };
  }
}
