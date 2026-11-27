-- StatUp: amigos, rival y licencias de cazador.
-- Vive en el mismo proyecto que Acyz Lab; por eso lleva el prefijo plan12_.
-- Pégalo en Supabase → SQL Editor → New query → Run (después de plan12.sql).

-- Ficha pública de cada cazador (solo la ven él mismo y sus amigos)
create table if not exists public.plan12_profiles (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  email        text not null,
  code         text not null,
  display_name text not null default '',
  card         jsonb not null default '{}'::jsonb,
  updated_at   timestamptz not null default now()
);
create unique index if not exists plan12_profiles_code on public.plan12_profiles (code);

-- Solicitudes y amistades
create table if not exists public.plan12_friendships (
  id         bigint generated always as identity primary key,
  requester  uuid not null references auth.users (id) on delete cascade,
  addressee  uuid not null references auth.users (id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  check (requester <> addressee)
);
create unique index if not exists plan12_friendships_pair
  on public.plan12_friendships (least(requester, addressee), greatest(requester, addressee));

alter table public.plan12_profiles enable row level security;
alter table public.plan12_friendships enable row level security;

-- ¿Hay una solicitud o amistad entre a y b?
create or replace function public.plan12_are_connected(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from plan12_friendships f
    where (f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a)
  );
$$;

-- Buscar a alguien por código de cazador o por correo exacto (solo devuelve id y nombre)
create or replace function public.plan12_find_user(p_q text)
returns table (user_id uuid, display_name text, code text)
language sql stable security definer set search_path = public as $$
  select p.user_id, p.display_name, p.code from plan12_profiles p
  where (upper(p.code) = upper(trim(p_q)) or lower(p.email) = lower(trim(p_q)))
    and p.user_id <> auth.uid()
  limit 1;
$$;
revoke all on function public.plan12_find_user(text) from public, anon;
grant execute on function public.plan12_find_user(text) to authenticated;
revoke all on function public.plan12_are_connected(uuid, uuid) from public, anon;
grant execute on function public.plan12_are_connected(uuid, uuid) to authenticated;

-- Reglas de la ficha
drop policy if exists "plan12 ver mi ficha y la de mis amigos" on public.plan12_profiles;
drop policy if exists "plan12 crear mi ficha" on public.plan12_profiles;
drop policy if exists "plan12 actualizar mi ficha" on public.plan12_profiles;
create policy "plan12 ver mi ficha y la de mis amigos" on public.plan12_profiles
  for select to authenticated
  using (user_id = (select auth.uid()) or public.plan12_are_connected((select auth.uid()), user_id));
create policy "plan12 crear mi ficha" on public.plan12_profiles
  for insert to authenticated
  with check (user_id = (select auth.uid()) and lower(email) = lower((select auth.jwt() ->> 'email')));
create policy "plan12 actualizar mi ficha" on public.plan12_profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and lower(email) = lower((select auth.jwt() ->> 'email')));

-- Reglas de las amistades
drop policy if exists "plan12 ver mis solicitudes" on public.plan12_friendships;
drop policy if exists "plan12 enviar solicitud" on public.plan12_friendships;
drop policy if exists "plan12 aceptar solicitud" on public.plan12_friendships;
drop policy if exists "plan12 borrar amistad" on public.plan12_friendships;
create policy "plan12 ver mis solicitudes" on public.plan12_friendships
  for select to authenticated using ((select auth.uid()) in (requester, addressee));
create policy "plan12 enviar solicitud" on public.plan12_friendships
  for insert to authenticated with check (requester = (select auth.uid()) and status = 'pending');
create policy "plan12 aceptar solicitud" on public.plan12_friendships
  for update to authenticated using (addressee = (select auth.uid())) with check (addressee = (select auth.uid()) and status = 'accepted');
create policy "plan12 borrar amistad" on public.plan12_friendships
  for delete to authenticated using ((select auth.uid()) in (requester, addressee));
revoke update on public.plan12_friendships from authenticated;
grant update (status) on public.plan12_friendships to authenticated;
