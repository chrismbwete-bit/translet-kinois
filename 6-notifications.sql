-- À exécuter dans Supabase > SQL Editor (après 1-schema.sql et 4-admin.sql)

-- Coordonnées privées : lisibles seulement par leur propriétaire (et par le serveur avec la clé service_role)
create table if not exists public.private_contacts (
  uid uuid primary key references auth.users(id) on delete cascade,
  phone text,
  notify_email boolean not null default true,
  notify_sms boolean not null default false,
  updated timestamptz default now()
);
alter table public.private_contacts enable row level security;
drop policy if exists own_all on public.private_contacts;
create policy own_all on public.private_contacts for all to authenticated
  using (uid = auth.uid()) with check (uid = auth.uid());

-- Journal anti-spam des alertes (accessible uniquement par le serveur)
create table if not exists public.notif_log (
  sender uuid not null,
  recipient uuid not null,
  kind text not null,
  ts timestamptz not null default now()
);
create index if not exists notif_log_idx on public.notif_log (sender, recipient, kind, ts desc);
alter table public.notif_log enable row level security;  -- aucune règle : seul le serveur (service_role) y accède

-- Abonnements aux notifications push (barre de notification, même application fermée)
create table if not exists public.push_subs (
  endpoint text primary key,
  uid uuid not null references auth.users(id) on delete cascade,
  sub jsonb not null,
  created timestamptz default now()
);
alter table public.push_subs enable row level security;
drop policy if exists own_all on public.push_subs;
create policy own_all on public.push_subs for all to authenticated
  using (uid = auth.uid()) with check (uid = auth.uid());
