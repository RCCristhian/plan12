-- Plan 12 Semanas: tabla para guardar el progreso de cada usuario.
-- Vive en el mismo proyecto que Acyz Lab; por eso lleva el prefijo plan12_.
-- Pégalo en Supabase → SQL Editor → New query → Run.

create table if not exists public.plan12_user_data (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Seguridad: cada persona solo puede ver y cambiar su propia fila.
alter table public.plan12_user_data enable row level security;

drop policy if exists "plan12 leer mis datos" on public.plan12_user_data;
drop policy if exists "plan12 crear mis datos" on public.plan12_user_data;
drop policy if exists "plan12 actualizar mis datos" on public.plan12_user_data;
drop policy if exists "plan12 borrar mis datos" on public.plan12_user_data;

create policy "plan12 leer mis datos" on public.plan12_user_data
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "plan12 crear mis datos" on public.plan12_user_data
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "plan12 actualizar mis datos" on public.plan12_user_data
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "plan12 borrar mis datos" on public.plan12_user_data
  for delete to authenticated using ((select auth.uid()) = user_id);
