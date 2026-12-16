-- À exécuter dans Supabase > SQL Editor (après 1-schema.sql et 4-admin.sql)

-- 1) Règles d'écriture mises à jour : profils, présence, shorts, étoiles
create or replace function public.kv_ok(c text, i text, d jsonb) returns boolean
language sql stable as $$
  select public.is_admin() or case c
    when 'profiles'  then i = auth.uid()::text
    when 'presence'  then i = auth.uid()::text
    when 'bugs'      then d->>'uid' = auth.uid()::text
    when 'shorts'    then d->>'uid' = auth.uid()::text
    when 'stars'     then right(i, 36) = auth.uid()::text
    when 'admins'    then false
    when 'languages' then false
    else true end
$$;

-- 2) Stockage des vidéos (public en lecture, 15 Mo maximum par vidéo)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shorts', 'shorts', true, 15728640, array['video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public = true, file_size_limit = 15728640,
  allowed_mime_types = array['video/mp4','video/webm','video/quicktime'];

drop policy if exists shorts_select on storage.objects;
drop policy if exists shorts_insert on storage.objects;
drop policy if exists shorts_delete on storage.objects;
create policy shorts_select on storage.objects for select using (bucket_id = 'shorts');
create policy shorts_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'shorts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy shorts_delete on storage.objects for delete to authenticated
  using (bucket_id = 'shorts' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- 3) Supprimer un utilisateur (administrateurs seulement) : compte, profil, shorts, étoiles, bugs
create or replace function public.admin_delete_user(p_id text) returns text
language plpgsql security definer set search_path = public, auth as $$
declare v uuid;
begin
  if not public.is_admin() then raise exception 'Réservé aux administrateurs'; end if;
  v := p_id::uuid;
  if exists (select 1 from public.kv where collection = 'admins' and id = p_id) then
    raise exception 'Retirez d’abord ce compte de la liste des administrateurs';
  end if;
  delete from public.kv where
       (collection in ('profiles','presence') and id = p_id)
    or (collection = 'shorts' and data->>'uid' = p_id)
    or (collection = 'stars'  and right(id, 36) = p_id)
    or (collection = 'bugs'   and data->>'uid' = p_id);
  delete from auth.users where id = v;
  return 'ok';
end $$;
revoke all on function public.admin_delete_user(text) from public, anon;
grant execute on function public.admin_delete_user(text) to authenticated;
