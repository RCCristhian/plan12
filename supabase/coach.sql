-- StatUp: entrenadores y planes personalizados.
-- El administrador da el rol de entrenador a sus amigos. Un entrenador arma el plan
-- de cualquiera de sus amigos (pasa a ser su cliente) y puede ver sus entrenos.
-- Pegar en Supabase → SQL Editor → Run (después de social.sql).

create table if not exists public.plan12_roles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role       text not null check (role in ('admin', 'coach')),
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.plan12_coach_plans (
  client_id  uuid primary key references auth.users (id) on delete cascade,
  coach_id   uuid not null references auth.users (id) on delete cascade,
  plan       jsonb not null default '{}'::jsonb check (pg_column_size(plan) < 200000),
  review_at  date not null default (current_date + 21),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (client_id <> coach_id)
);
create index if not exists plan12_coach_plans_coach on public.plan12_coach_plans (coach_id);

alter table public.plan12_roles enable row level security;
alter table public.plan12_coach_plans enable row level security;

create or replace function public.plan12_is_coach(u uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from plan12_roles r where r.user_id = u and r.role in ('admin', 'coach'));
$$;
create or replace function public.plan12_is_admin(u uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from plan12_roles r where r.user_id = u and r.role = 'admin');
$$;
create or replace function public.plan12_are_friends(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from plan12_friendships f
    where f.status = 'accepted' and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a))
  );
$$;
-- ¿u entrena a c?
create or replace function public.plan12_coaches(u uuid, c uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from plan12_coach_plans p where p.coach_id = u and p.client_id = c);
$$;

-- El administrador da o quita el rol de entrenador a un amigo
create or replace function public.plan12_set_coach(p_user uuid, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not plan12_is_admin(auth.uid()) then raise exception 'Solo el administrador puede dar el rol de entrenador'; end if;
  if not plan12_are_friends(auth.uid(), p_user) then raise exception 'Solo puedes nombrar entrenador a un amigo'; end if;
  if plan12_is_admin(p_user) then return; end if;
  if p_on then
    insert into plan12_roles (user_id, role, granted_by) values (p_user, 'coach', auth.uid())
    on conflict (user_id) do nothing;
  else
    delete from plan12_roles where user_id = p_user and role = 'coach';
  end if;
end;
$$;

revoke all on function public.plan12_is_coach(uuid) from public, anon;
revoke all on function public.plan12_is_admin(uuid) from public, anon;
revoke all on function public.plan12_are_friends(uuid, uuid) from public, anon;
revoke all on function public.plan12_coaches(uuid, uuid) from public, anon;
revoke all on function public.plan12_set_coach(uuid, boolean) from public, anon;
grant execute on function public.plan12_is_coach(uuid) to authenticated;
grant execute on function public.plan12_is_admin(uuid) to authenticated;
grant execute on function public.plan12_are_friends(uuid, uuid) to authenticated;
grant execute on function public.plan12_coaches(uuid, uuid) to authenticated;
grant execute on function public.plan12_set_coach(uuid, boolean) to authenticated;

-- Roles: los ves de ti y de tus amigos. Solo se cambian con plan12_set_coach.
drop policy if exists "plan12 ver roles" on public.plan12_roles;
create policy "plan12 ver roles" on public.plan12_roles
  for select to authenticated
  using (user_id = (select auth.uid()) or public.plan12_are_connected((select auth.uid()), user_id));

-- Planes: los ven el cliente y su entrenador; solo un entrenador amigo del cliente los crea o cambia.
drop policy if exists "plan12 ver plan de entrenador" on public.plan12_coach_plans;
drop policy if exists "plan12 crear plan de entrenador" on public.plan12_coach_plans;
drop policy if exists "plan12 cambiar plan de entrenador" on public.plan12_coach_plans;
drop policy if exists "plan12 quitar plan de entrenador" on public.plan12_coach_plans;
create policy "plan12 ver plan de entrenador" on public.plan12_coach_plans
  for select to authenticated using ((select auth.uid()) in (client_id, coach_id));
create policy "plan12 crear plan de entrenador" on public.plan12_coach_plans
  for insert to authenticated
  with check (coach_id = (select auth.uid()) and public.plan12_is_coach((select auth.uid())) and public.plan12_are_friends((select auth.uid()), client_id));
create policy "plan12 cambiar plan de entrenador" on public.plan12_coach_plans
  for update to authenticated
  using (coach_id = (select auth.uid()))
  with check (coach_id = (select auth.uid()) and public.plan12_is_coach((select auth.uid())) and public.plan12_are_friends((select auth.uid()), client_id));
create policy "plan12 quitar plan de entrenador" on public.plan12_coach_plans
  for delete to authenticated using ((select auth.uid()) in (client_id, coach_id));

-- El entrenador puede leer (no cambiar) los datos de entreno de sus clientes
drop policy if exists "plan12 entrenador lee a su cliente" on public.plan12_user_data;
create policy "plan12 entrenador lee a su cliente" on public.plan12_user_data
  for select to authenticated using (public.plan12_coaches((select auth.uid()), user_id));

-- Administrador (se pone una sola vez, con su user_id):
-- insert into public.plan12_roles (user_id, role) values ('<uuid>', 'admin') on conflict (user_id) do update set role = 'admin';

-- Para armar el PRIMER plan (antes de ser cliente): un entrenador puede leer de un amigo
-- solo lo necesario para la propuesta (perfil, programa, equipo, cargas, peso). No ve sus sesiones.
create or replace function public.plan12_coach_peek(p_client uuid)
returns table (data jsonb, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
           'profile',  d.data->'profile',
           'program',  d.data->'program',
           'gym',      d.data->'gym',
           'weekCfg',  d.data->'weekCfg',
           'progress', d.data->'progress',
           'body',     d.data->'body',
           'block',    d.data->'block',
           'sys',      jsonb_build_object('avatar', d.data->'sys'->'avatar')),
         d.updated_at
  from plan12_user_data d
  where d.user_id = p_client
    and plan12_is_coach(auth.uid())
    and (plan12_are_friends(auth.uid(), p_client) or plan12_coaches(auth.uid(), p_client));
$$;
revoke all on function public.plan12_coach_peek(uuid) from public, anon;
grant execute on function public.plan12_coach_peek(uuid) to authenticated;

-- ===== Solicitud de entrenador: el amigo tiene que aceptar =====
-- Los planes que ya existían quedan aceptados ('active'); los nuevos empiezan 'pending'.
alter table public.plan12_coach_plans add column if not exists status text not null default 'active' check (status in ('pending', 'active'));

-- Solo el propio cliente puede cambiar el estado; lo que crea el entrenador nace pendiente.
create or replace function public.plan12_coach_status_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is distinct from new.client_id then new.status := 'pending'; end if;
  elsif auth.uid() is distinct from new.client_id then
    new.status := old.status;
  end if;
  return new;
end;
$$;
drop trigger if exists plan12_coach_status_guard on public.plan12_coach_plans;
create trigger plan12_coach_status_guard before insert or update on public.plan12_coach_plans
  for each row execute function public.plan12_coach_status_guard();

-- El cliente acepta a su entrenador
create or replace function public.plan12_coach_accept()
returns void language sql security definer set search_path = public as $$
  update plan12_coach_plans set status = 'active', review_at = current_date + 21, updated_at = now()
  where client_id = auth.uid() and status = 'pending';
$$;
revoke all on function public.plan12_coach_accept() from public, anon;
grant execute on function public.plan12_coach_accept() to authenticated;

-- El entrenador solo ve los entrenos completos de quien ya lo aceptó
create or replace function public.plan12_coaches(u uuid, c uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from plan12_coach_plans p where p.coach_id = u and p.client_id = c and p.status = 'active');
$$;

-- Lectura limitada para armar el plan: también sus cambios de ejercicios (para partir de su plan actual)
create or replace function public.plan12_coach_peek(p_client uuid)
returns table (data jsonb, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
           'profile',   d.data->'profile',
           'program',   d.data->'program',
           'gym',       d.data->'gym',
           'weekCfg',   d.data->'weekCfg',
           'progress',  d.data->'progress',
           'body',      d.data->'body',
           'block',     d.data->'block',
           'planEdits', d.data->'planEdits',
           'sys',       jsonb_build_object('avatar', d.data->'sys'->'avatar')),
         d.updated_at
  from plan12_user_data d
  where d.user_id = p_client
    and plan12_is_coach(auth.uid())
    and (plan12_are_friends(auth.uid(), p_client) or plan12_coaches(auth.uid(), p_client));
$$;
