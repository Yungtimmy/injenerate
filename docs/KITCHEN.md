# Saved characters and Kitchen

The studio can save a character, and a download also records that combination. Kitchen at `/kitchen` is the admin gallery of those rows.

## Architecture choice

The v1 app was a static export. Saving and Kitchen now run as a Next.js server on Vercel:

- `POST /api/characters` validates the selection against `src/data/manifest.json`, then calls `upsert_saved_character`.
- That function is `security definer`. It validates through the existing trigger, rate-limits, keeps one row per visitor and combination, and upgrades a download to a save. It returns only `id`, `source`, and `name`.
- Kitchen pages check the admin session on the server before any saved character is loaded.
- Kitchen reads use the signed-in admin session and the publishable key. RLS still allows select only when `is_kitchen_admin()` is true.

The hosted project can run with only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. `SUPABASE_SECRET_KEY` is optional.

Row-level security is still the database boundary. An anonymous visitor can save through the upsert function and cannot read saved characters. Only an admin can read them.

If the database env vars are missing, `/studio` still works. Save and download still composite the PNG. The save request fails with a toast.

Local verification can use Postgres through `DATABASE_URL` when Supabase is not configured. That path is for development only. Production uses Supabase.

## Schema

`public.saved_characters`

| column | meaning |
|---|---|
| `id` | row id |
| `visitor_id` | anonymous id kept in the browser |
| `combo_key` | trait picks + background (+ upload fingerprint) |
| `pick` | every trait category |
| `background_id` | catalog background, or `bg-upload` |
| `name` | optional visitor name, up to 80 characters |
| `source` | `save` or `download` |
| `preview_bytes` | composite preview for Kitchen |
| `upload_bytes` | custom background image, when used |
| `created_at` / `updated_at` | first save and latest save |

`unique (visitor_id, combo_key)` keeps one row per visitor and combination. Saving the same character twice updates that row. If the first write came from Download and the same visitor later taps Save, `source` becomes `save`. A later download does not change a `save` row back to `download`.

Catalog tables `trait_categories`, `trait_assets`, and `trait_backgrounds` are seeded from the current manifest. A trigger rejects unknown traits, missing required categories, and oversized images.

`public.admins` lists Supabase Auth user ids that may open Kitchen.

## RLS

- `anon` / `authenticated`: `INSERT` on `saved_characters`
- `anon`: no `SELECT`
- `authenticated`: `SELECT` only when `auth.uid()` is in `admins`
- no visitor `UPDATE` or `DELETE` policies
- catalog tables are readable, not writable, by API roles

The app server writes through `upsert_saved_character` with the publishable key. Direct PostgREST inserts still hit the trigger. The upsert function does not return saved-character contents to the caller.

Abuse protection: 30 new combinations per visitor per hour, enforced in the trigger and again on the server. Payloads are size-capped.

## Environment variables

| name | where | purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser + server | project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | browser + server | publishable key |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | optional fallback | legacy anon key |
| `SUPABASE_SECRET_KEY` | optional, server only | secret key, not required |
| `SUPABASE_SERVICE_ROLE_KEY` | optional fallback | legacy service role key |

The required vars are the project URL and the publishable key. Never put a secret key in a `NEXT_PUBLIC_` variable.

## Create an admin

1. Create a Supabase project. This repo does not create one.
2. Run `supabase/migrations/20261223120000_saved_characters.sql`, then `supabase/migrations/20261223140000_publishable_upsert.sql`, in the SQL editor.
3. In Authentication, add a user with email and password. Turn off public sign-ups if you do not want visitors creating accounts.
4. Copy that user's UUID and insert it:

```sql
insert into public.admins (user_id) values ('paste-auth-user-uuid');
```

5. Set the env vars on Vercel. Do not deploy from this change until you choose to.
6. Open `/kitchen` and sign in with that email and password.

## Local Postgres

```bash
bash scripts/setup-local-db.sh
```

Then set `DATABASE_URL`, `KITCHEN_LOCAL_EMAIL`, and `KITCHEN_LOCAL_PASSWORD` in `.env.local` and run `npm run dev`. Apply both SQL files after the local auth stub in `scripts/local-auth-stub.sql`.
