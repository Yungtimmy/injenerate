-- Kitchen is public. The publishable/anon role may read saved characters
-- and their preview images. Anonymous updates and deletes stay denied.

grant select on table public.saved_characters to anon, authenticated;

drop policy if exists saved_characters_admin_select on public.saved_characters;
drop policy if exists saved_characters_public_select on public.saved_characters;
create policy saved_characters_public_select on public.saved_characters
  for select to anon, authenticated
  using (true);
