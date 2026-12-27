# Trait upload at /upload

`/upload` is a password-protected page for adding and editing traits without touching code or files by hand.

## Password

- The page and every `/api/upload/*` endpoint require the upload password.
- The password is checked on the server. The browser gets an HTTP-only cookie for 7 days.
- Set `UPLOAD_PASSWORD` in the server environment to change it. When the variable is empty or missing, the default is `Angel245#`.
- This repository is public. The default password is written in `src/lib/upload-auth.ts`, so anyone who can read the repo can see it. Set `UPLOAD_PASSWORD` to a private value on a deployed server.
- Ten wrong tries from one address in a minute get a temporary block.

## What it can do

1. **Add a category.** For example `Hair`. Pick a draw layer. Numbers follow `docs/ARCHITECTURE.md`: body 20, clothing 40, face 60, mask 80. Hair usually fits around 70. New categories are optional and get a `None` choice.
2. **Add a trait.** Pick a category, type a name, optionally pick a rarity tier, and upload a square PNG with a transparent background (256 × 256 or larger). The uploader:
   - saves the PNG as `traits/<category>/<slug>.png` in cloud storage (or `public/traits/` on a local server);
   - writes a 1024 × 1024 WebP preview as `preview/<category>/<slug>.webp` in the same place;
   - adds the asset to the catalog manifest, including `scale = 4800 / image width`, so any square size lines up on the artboard.
3. **Edit a trait.** Rename it, change its rarity tier, or replace its image (same file name, new pixels; the scale is recalculated).
4. **Reorder.** Move a trait up or down in its category.
5. **Delete.** Delete a trait, or delete a category together with all of its traits. The default trait of a category and the last trait of a category are kept, and at least one category must stay.

Trait names must be unique inside a category. A duplicate name is rejected with a clear error.

After a change, reload `/studio`. The studio fetches `/api/traits` when it opens, so traits from the manifest on disk replace the built-in list.

## How it is stored

- **Hosted (Vercel and other servers): Supabase Storage.** When `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`) are set, the uploader uses the `trait-assets` bucket. It creates the bucket on the first upload if it does not exist. The bucket holds:
  - `traits/<category>/<slug>.png` — the uploaded PNG;
  - `preview/<category>/<slug>.webp` — the 1024 × 1024 preview;
  - `catalog/manifest.json` — the catalog manifest.
- **Local server:** when the Supabase secret key is missing, the uploader writes to `public/traits/`, `public/preview/` and `src/data/manifest.json`, the same as before.
- `GET /api/traits` serves the newest manifest: from cloud storage on hosted servers, from disk locally. It falls back to the built-in catalog when the manifest is missing.
- `POST /api/characters` also refreshes its catalog before it validates a save.
- `/traits/...` and `/preview/...` serve images from cloud storage first, then from the files shipped with the app.
- `SUPABASE_SECRET_KEY` is server-only. Never put it in a `NEXT_PUBLIC_` variable.

## Database catalog

Saving a character checks the pick against `trait_categories` and `trait_assets` in the database. Each upload tries to update those tables:

- `DATABASE_URL` mode: updates the local Postgres catalog.
- Supabase mode: needs `SUPABASE_SECRET_KEY` (server only). Without it the file change is saved, and the page shows a warning.

If the warning shows, saves that use the new traits can fail until the catalog is updated. `src/lib/rls.test.ts` also compares the first migration SQL with the shipped manifest; after you add traits permanently, add them to a new migration or regenerate that seed.

## Files

- `src/lib/upload-auth.ts` — password check and cookie token
- `src/lib/trait-admin.ts` — add, update, reorder and delete traits and categories
- `src/lib/manifest-disk.ts` — read, validate and write the manifest, and read/write trait images
- `src/lib/trait-storage.ts` — Supabase Storage calls (bucket `trait-assets`)
- `src/lib/catalog-sync.ts` — database catalog sync
- `src/app/upload/page.tsx`, `src/components/UploadLogin.tsx`, `src/components/UploadManager.tsx`, `src/app/upload/upload.css`
- `src/app/api/upload/*` — login, logout, trait and category endpoints
- `src/app/api/traits/route.ts` — public catalog for the studio
