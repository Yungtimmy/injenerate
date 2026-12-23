-- Let the studio save with the publishable key.
-- The first migration is already applied on the hosted project.
-- This replaces upsert_saved_character with a security-definer function
-- that writes the row and returns only id, source, and name.

drop function if exists public.upsert_saved_character(uuid, text, jsonb, text, text, text, text, bytea, text, bytea, text);

create function public.upsert_saved_character(
  p_visitor_id uuid,
  p_combo_key text,
  p_pick jsonb,
  p_background_id text,
  p_name text,
  p_source text,
  p_preview_mime text,
  p_preview_bytes bytea,
  p_upload_mime text,
  p_upload_bytes bytea,
  p_config_hash text
) returns table (
  id uuid,
  source text,
  name text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  saved public.saved_characters;
begin
  insert into public.saved_characters (
    visitor_id, combo_key, pick, background_id, name, source,
    preview_mime, preview_bytes, upload_mime, upload_bytes, config_hash
  ) values (
    p_visitor_id, p_combo_key, p_pick, p_background_id, p_name, p_source,
    p_preview_mime, p_preview_bytes, p_upload_mime, p_upload_bytes, p_config_hash
  )
  on conflict (visitor_id, combo_key) do update set
    name = coalesce(excluded.name, public.saved_characters.name),
    source = case
      when public.saved_characters.source = 'save' or excluded.source = 'save' then 'save'
      else 'download'
    end,
    preview_mime = coalesce(excluded.preview_mime, public.saved_characters.preview_mime),
    preview_bytes = coalesce(excluded.preview_bytes, public.saved_characters.preview_bytes),
    upload_mime = coalesce(excluded.upload_mime, public.saved_characters.upload_mime),
    upload_bytes = coalesce(excluded.upload_bytes, public.saved_characters.upload_bytes),
    pick = excluded.pick,
    background_id = excluded.background_id,
    config_hash = excluded.config_hash,
    updated_at = now()
  returning * into saved;

  id := saved.id;
  source := saved.source;
  name := saved.name;
  return next;
end;
$$;

revoke all on function public.upsert_saved_character(uuid, text, jsonb, text, text, text, text, bytea, text, bytea, text) from public;
grant execute on function public.upsert_saved_character(uuid, text, jsonb, text, text, text, text, bytea, text, bytea, text) to anon, authenticated, service_role;

-- Kitchen admin checks use the signed-in session. The function stays security invoker
-- and only reports whether auth.uid() is in admins.
grant execute on function public.is_kitchen_admin() to authenticated, service_role;
