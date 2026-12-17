-- À exécuter dans Supabase > SQL Editor (après 8-moderation.sql)

-- 1) Les visiteurs sans compte peuvent LIRE les shorts, étoiles, commentaires et langues
grant select on public.kv to anon;
drop policy if exists kv_select_anon on public.kv;
create policy kv_select_anon on public.kv for select to anon
  using (collection in ('shorts', 'stars', 'comments', 'modflags', 'languages'));

-- 2) ÉCRIRE (étoile, commentaire, message, short, profil...) exige un vrai compte :
--    les sessions « anonymes » (traduction seulement) sont refusées côté serveur
create or replace function public.kv_ok(c text, i text, d jsonb) returns boolean
language sql stable as $$
  select coalesce((auth.jwt()->>'is_anonymous')::boolean, false) = false
     and (public.is_admin() or case c
       when 'profiles'  then i = auth.uid()::text
       when 'presence'  then i = auth.uid()::text
       when 'bugs'      then d->>'uid' = auth.uid()::text
       when 'shorts'    then d->>'uid' = auth.uid()::text
       when 'stars'     then right(i, 36) = auth.uid()::text
       when 'reports'   then right(i, 36) = auth.uid()::text
       when 'comments'  then d->>'uid' = auth.uid()::text or d->>'sowner' = auth.uid()::text
       when 'modflags'  then false
       when 'admins'    then false
       when 'languages' then false
       else true end)
$$;

-- 3) Publier une vidéo : compte réel obligatoire
drop policy if exists shorts_insert on storage.objects;
create policy shorts_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'shorts'
    and (storage.foldername(name))[1] = auth.uid()::text
    and coalesce((auth.jwt()->>'is_anonymous')::boolean, false) = false);
