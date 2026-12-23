-- Saved studio characters for Kitchen.
-- Apply in the Supabase SQL editor or with the Supabase CLI.
-- Catalog rows match src/data/manifest.json at the time of this migration.

create table if not exists public.trait_categories (
  id text primary key,
  required boolean not null,
  allow_none boolean not null
);

create table if not exists public.trait_assets (
  id text primary key,
  category_id text not null references public.trait_categories (id)
);

create index if not exists trait_assets_category_id_idx on public.trait_assets (category_id);

create table if not exists public.trait_backgrounds (
  id text primary key
);

create table if not exists public.admins (
  user_id uuid primary key,
  created_at timestamptz not null default now()
);

do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'auth' and table_name = 'users'
  ) and not exists (
    select 1 from pg_constraint where conname = 'admins_user_id_fkey'
  ) then
    alter table public.admins
      add constraint admins_user_id_fkey
      foreign key (user_id) references auth.users (id) on delete cascade;
  end if;
end $$;

create table if not exists public.saved_characters (
  id uuid primary key default gen_random_uuid(),
  visitor_id uuid not null,
  combo_key text not null,
  pick jsonb not null,
  background_id text not null,
  name text,
  source text not null,
  preview_mime text,
  preview_bytes bytea,
  upload_mime text,
  upload_bytes bytea,
  config_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint saved_characters_source_check check (source in ('save', 'download')),
  constraint saved_characters_name_check check (name is null or char_length(name) between 1 and 80),
  constraint saved_characters_visitor_combo_key unique (visitor_id, combo_key)
);

create index if not exists saved_characters_created_at_idx on public.saved_characters (created_at desc);
create index if not exists saved_characters_updated_at_idx on public.saved_characters (updated_at desc);
create index if not exists saved_characters_visitor_id_idx on public.saved_characters (visitor_id);
create index if not exists saved_characters_source_idx on public.saved_characters (source);

insert into public.trait_categories (id, required, allow_none) values
  ('body', true, false),
  ('clothing', false, true),
  ('face', true, false),
  ('mask', false, true)
on conflict (id) do update set required = excluded.required, allow_none = excluded.allow_none;

insert into public.trait_assets (id, category_id) values
  ('body-bronzy', 'body'),
  ('body-espresso', 'body'),
  ('body-light-skin', 'body'),
  ('clothing-black-leather-jacket', 'clothing'),
  ('clothing-nvidia-leather-jacket', 'clothing'),
  ('clothing-gta-6-inspired-top', 'clothing'),
  ('clothing-inj-y2k-top', 'clothing'),
  ('clothing-inj-y2k-black', 'clothing'),
  ('clothing-inj-y2k-purple', 'clothing'),
  ('clothing-inj-y2k-red', 'clothing'),
  ('face-smile-black', 'face'),
  ('face-smile-purple', 'face'),
  ('face-smile-red', 'face'),
  ('mask-neon-bandana', 'mask'),
  ('mask-black-bandana', 'mask'),
  ('mask-purple-bandana', 'mask'),
  ('mask-red-bandana', 'mask'),
  ('mask-gas-mask-1', 'mask'),
  ('mask-gas-mask-2', 'mask'),
  ('mask-gas-mask-3', 'mask')
on conflict (id) do update set category_id = excluded.category_id;

insert into public.trait_backgrounds (id) values
  ('bg-transparent'),
  ('bg-studio-light'),
  ('bg-cream'),
  ('bg-electric-blue'),
  ('bg-mute-gold'),
  ('bg-rose'),
  ('bg-teal'),
  ('bg-violet-lock'),
  ('bg-upload')
on conflict (id) do nothing;

create or replace function public.is_kitchen_admin()
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select exists (
    select 1
    from public.admins
    where user_id = (select auth.uid())
  );
$$;

create or replace function public.recent_save_count(p_visitor uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::int
  from public.saved_characters
  where visitor_id = p_visitor
    and updated_at > now() - interval '1 hour';
$$;

revoke all on function public.recent_save_count(uuid) from public;
grant execute on function public.recent_save_count(uuid) to anon, authenticated, service_role;

create or replace function public.validate_saved_character()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  category record;
  asset_id text;
  recent integer;
begin
  if new.visitor_id is null then
    raise exception 'visitor_id is required';
  end if;

  if new.source not in ('save', 'download') then
    raise exception 'source must be save or download';
  end if;

  if jsonb_typeof(new.pick) <> 'object' then
    raise exception 'pick must be an object';
  end if;

  if (select count(*) from jsonb_object_keys(new.pick)) <> (select count(*) from public.trait_categories) then
    raise exception 'pick must include every trait category';
  end if;

  for category in select id, required, allow_none from public.trait_categories loop
    if not (new.pick ? category.id) then
      raise exception 'missing category %', category.id;
    end if;
    if jsonb_typeof(new.pick -> category.id) = 'null' then
      if category.required or not category.allow_none then
        raise exception 'category % is required', category.id;
      end if;
    else
      asset_id := new.pick ->> category.id;
      if asset_id is null or not exists (
        select 1 from public.trait_assets
        where id = asset_id and category_id = category.id
      ) then
        raise exception 'invalid trait for category %', category.id;
      end if;
    end if;
  end loop;

  if not exists (select 1 from public.trait_backgrounds where id = new.background_id) then
    raise exception 'unknown background';
  end if;

  if new.background_id = 'bg-upload' and new.upload_bytes is null then
    raise exception 'uploaded background image is required';
  end if;

  if new.background_id <> 'bg-upload' and new.upload_bytes is not null then
    raise exception 'upload is only allowed with a custom background';
  end if;

  if new.preview_bytes is not null and octet_length(new.preview_bytes) > 400000 then
    raise exception 'preview is too large';
  end if;

  if new.upload_bytes is not null and octet_length(new.upload_bytes) > 1500000 then
    raise exception 'uploaded background is too large';
  end if;

  if tg_op = 'INSERT' then
    recent := public.recent_save_count(new.visitor_id);
    if recent >= 30 then
      raise exception 'rate limit exceeded';
    end if;
  end if;

  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists saved_characters_validate on public.saved_characters;
create trigger saved_characters_validate
before insert or update on public.saved_characters
for each row execute function public.validate_saved_character();

create or replace function public.upsert_saved_character(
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
) returns public.saved_characters
language plpgsql
security invoker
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
  return saved;
end;
$$;

alter table public.trait_categories enable row level security;
alter table public.trait_assets enable row level security;
alter table public.trait_backgrounds enable row level security;
alter table public.admins enable row level security;
alter table public.saved_characters enable row level security;

alter table public.trait_categories force row level security;
alter table public.trait_assets force row level security;
alter table public.trait_backgrounds force row level security;
alter table public.admins force row level security;
alter table public.saved_characters force row level security;

revoke all on table public.trait_categories from public, anon, authenticated;
revoke all on table public.trait_assets from public, anon, authenticated;
revoke all on table public.trait_backgrounds from public, anon, authenticated;
revoke all on table public.admins from public, anon, authenticated;
revoke all on table public.saved_characters from public, anon, authenticated;

grant select on table public.trait_categories to anon, authenticated;
grant select on table public.trait_assets to anon, authenticated;
grant select on table public.trait_backgrounds to anon, authenticated;
grant select on table public.admins to authenticated;
grant insert on table public.saved_characters to anon, authenticated;
grant select on table public.saved_characters to authenticated;
grant execute on function public.is_kitchen_admin() to authenticated;
grant execute on function public.upsert_saved_character(uuid, text, jsonb, text, text, text, text, bytea, text, bytea, text) to anon, authenticated;

grant all on table public.trait_categories to service_role;
grant all on table public.trait_assets to service_role;
grant all on table public.trait_backgrounds to service_role;
grant all on table public.admins to service_role;
grant all on table public.saved_characters to service_role;
grant execute on function public.upsert_saved_character(uuid, text, jsonb, text, text, text, text, bytea, text, bytea, text) to service_role;
grant execute on function public.is_kitchen_admin() to service_role;

drop policy if exists trait_categories_read on public.trait_categories;
create policy trait_categories_read on public.trait_categories
  for select to anon, authenticated using (true);

drop policy if exists trait_assets_read on public.trait_assets;
create policy trait_assets_read on public.trait_assets
  for select to anon, authenticated using (true);

drop policy if exists trait_backgrounds_read on public.trait_backgrounds;
create policy trait_backgrounds_read on public.trait_backgrounds
  for select to anon, authenticated using (true);

drop policy if exists admins_self_read on public.admins;
create policy admins_self_read on public.admins
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists saved_characters_anon_insert on public.saved_characters;
create policy saved_characters_anon_insert on public.saved_characters
  for insert to anon
  with check (true);

drop policy if exists saved_characters_authenticated_insert on public.saved_characters;
create policy saved_characters_authenticated_insert on public.saved_characters
  for insert to authenticated
  with check (true);

drop policy if exists saved_characters_admin_select on public.saved_characters;
create policy saved_characters_admin_select on public.saved_characters
  for select to authenticated
  using ((select public.is_kitchen_admin()));

-- Visitors cannot read saved characters, including their own.
-- Updates used by upsert run as the table owner / service role from the app server.
-- Direct anon updates stay denied because there is no UPDATE policy.
