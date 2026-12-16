-- À exécuter dans Supabase > SQL Editor (après 7-shorts.sql)

-- 1) Règles d'écriture : commentaires, signalements, décisions de modération
create or replace function public.kv_ok(c text, i text, d jsonb) returns boolean
language sql stable as $$
  select public.is_admin() or case c
    when 'profiles'  then i = auth.uid()::text
    when 'presence'  then i = auth.uid()::text
    when 'bugs'      then d->>'uid' = auth.uid()::text
    when 'shorts'    then d->>'uid' = auth.uid()::text
    when 'stars'     then right(i, 36) = auth.uid()::text
    when 'reports'   then right(i, 36) = auth.uid()::text
    when 'comments'  then d->>'uid' = auth.uid()::text or d->>'sowner' = auth.uid()::text
    when 'modflags'  then false   -- masquer / « sensible » / récompense : administrateurs seulement
    when 'admins'    then false
    when 'languages' then false
    else true end
$$;

-- 2) Lecture : un signalement n'est visible que par son auteur et les administrateurs
drop policy if exists kv_select on public.kv;
create policy kv_select on public.kv for select to authenticated using (
  collection not in ('admins', 'bugs', 'reports')
  or public.is_admin()
  or (collection = 'admins'  and id = auth.uid()::text)
  or (collection = 'bugs'    and data->>'uid' = auth.uid()::text)
  or (collection = 'reports' and right(id, 36) = auth.uid()::text)
);

-- 3) Suppression d'un utilisateur : efface aussi ses commentaires et ses signalements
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
    or (collection in ('shorts','bugs','comments') and data->>'uid' = p_id)
    or (collection in ('stars','reports') and right(id, 36) = p_id);
  delete from auth.users where id = v;
  return 'ok';
end $$;
revoke all on function public.admin_delete_user(text) from public, anon;
grant execute on function public.admin_delete_user(text) to authenticated;
