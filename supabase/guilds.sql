-- StatUp: gremios.
-- Cada cazador puede estar en un solo gremio. El líder no se elige: es siempre
-- el miembro con más XP ("el más fuerte manda") y solo él puede cambiar nombre y emblema.
-- Pegar en Supabase → SQL Editor → Run (después de social.sql).

create table if not exists public.plan12_guilds (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 2 and 32),
  motto      text not null default '' check (char_length(motto) <= 80),
  emblem     jsonb not null default '{}'::jsonb check (pg_column_size(emblem) < 120000),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.plan12_guild_members (
  guild_id   uuid not null references public.plan12_guilds (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  status     text not null default 'invited' check (status in ('invited', 'member')),
  invited_by uuid references auth.users (id) on delete set null,
  joined_at  timestamptz not null default now(),
  primary key (guild_id, user_id)
);
create unique index if not exists plan12_guild_one_per_user
  on public.plan12_guild_members (user_id) where status = 'member';

alter table public.plan12_guilds enable row level security;
alter table public.plan12_guild_members enable row level security;

-- ¿Tengo alguna relación (miembro o invitado) con el gremio g?
create or replace function public.plan12_in_guild(g uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from plan12_guild_members m where m.guild_id = g and m.user_id = auth.uid());
$$;
-- ¿u es miembro de g?
create or replace function public.plan12_guild_member(g uuid, u uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from plan12_guild_members m where m.guild_id = g and m.user_id = u and m.status = 'member');
$$;
-- Líder = miembro con más XP (empate: el que llegó antes)
create or replace function public.plan12_guild_leader(g uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select m.user_id from plan12_guild_members m
  left join plan12_profiles p on p.user_id = m.user_id
  where m.guild_id = g and m.status = 'member'
  order by coalesce(nullif(p.card ->> 'xp', '')::numeric, 0) desc, m.joined_at asc
  limit 1;
$$;
create or replace function public.plan12_are_friends(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from plan12_friendships f where f.status = 'accepted'
      and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a))
  );
$$;

-- Crear un gremio (te deja como miembro; si estabas en otro, sales de él)
create or replace function public.plan12_create_guild(p_name text, p_motto text, p_emblem jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare gid uuid; old uuid;
begin
  if auth.uid() is null then raise exception 'sin sesión'; end if;
  select guild_id into old from plan12_guild_members where user_id = auth.uid() and status = 'member';
  if old is not null then perform plan12_leave_guild(old); end if;
  insert into plan12_guilds (name, motto, emblem, created_by)
    values (trim(p_name), coalesce(trim(p_motto), ''), coalesce(p_emblem, '{}'::jsonb), auth.uid())
    returning id into gid;
  insert into plan12_guild_members (guild_id, user_id, status) values (gid, auth.uid(), 'member');
  return gid;
end; $$;

-- Aceptar una invitación (sales del gremio anterior si tenías uno)
create or replace function public.plan12_join_guild(g uuid)
returns void language plpgsql security definer set search_path = public as $$
declare old uuid;
begin
  if not exists (select 1 from plan12_guild_members where guild_id = g and user_id = auth.uid() and status = 'invited') then
    raise exception 'no tienes invitación';
  end if;
  select guild_id into old from plan12_guild_members where user_id = auth.uid() and status = 'member';
  if old is not null and old <> g then perform plan12_leave_guild(old); end if;
  update plan12_guild_members set status = 'member', joined_at = now() where guild_id = g and user_id = auth.uid();
end; $$;

-- Salir (si el gremio se queda sin miembros, desaparece)
create or replace function public.plan12_leave_guild(g uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from plan12_guild_members where guild_id = g and user_id = auth.uid();
  if not exists (select 1 from plan12_guild_members where guild_id = g and status = 'member') then
    delete from plan12_guilds where id = g;
  end if;
end; $$;

revoke all on function public.plan12_in_guild(uuid) from public, anon;
revoke all on function public.plan12_guild_member(uuid, uuid) from public, anon;
revoke all on function public.plan12_guild_leader(uuid) from public, anon;
revoke all on function public.plan12_are_friends(uuid, uuid) from public, anon;
revoke all on function public.plan12_create_guild(text, text, jsonb) from public, anon;
revoke all on function public.plan12_join_guild(uuid) from public, anon;
revoke all on function public.plan12_leave_guild(uuid) from public, anon;
grant execute on function public.plan12_in_guild(uuid) to authenticated;
grant execute on function public.plan12_guild_member(uuid, uuid) to authenticated;
grant execute on function public.plan12_guild_leader(uuid) to authenticated;
grant execute on function public.plan12_are_friends(uuid, uuid) to authenticated;
grant execute on function public.plan12_create_guild(text, text, jsonb) to authenticated;
grant execute on function public.plan12_join_guild(uuid) to authenticated;
grant execute on function public.plan12_leave_guild(uuid) to authenticated;

-- Reglas del gremio
drop policy if exists "plan12 ver mi gremio" on public.plan12_guilds;
drop policy if exists "plan12 el lider edita" on public.plan12_guilds;
create policy "plan12 ver mi gremio" on public.plan12_guilds
  for select to authenticated using (public.plan12_in_guild(id));
create policy "plan12 el lider edita" on public.plan12_guilds
  for update to authenticated
  using (public.plan12_guild_leader(id) = (select auth.uid()))
  with check (public.plan12_guild_leader(id) = (select auth.uid()));
revoke update on public.plan12_guilds from authenticated;
grant update (name, motto, emblem) on public.plan12_guilds to authenticated;

-- Reglas de los miembros
drop policy if exists "plan12 ver miembros" on public.plan12_guild_members;
drop policy if exists "plan12 invitar amigo" on public.plan12_guild_members;
drop policy if exists "plan12 salir o cancelar" on public.plan12_guild_members;
create policy "plan12 ver miembros" on public.plan12_guild_members
  for select to authenticated using (public.plan12_in_guild(guild_id));
create policy "plan12 invitar amigo" on public.plan12_guild_members
  for insert to authenticated
  with check (status = 'invited' and invited_by = (select auth.uid())
    and public.plan12_guild_member(guild_id, (select auth.uid()))
    and public.plan12_are_friends((select auth.uid()), user_id));
create policy "plan12 salir o cancelar" on public.plan12_guild_members
  for delete to authenticated
  using (user_id = (select auth.uid()) or (status = 'invited' and invited_by = (select auth.uid())));
revoke update on public.plan12_guild_members from authenticated;

-- Lista del gremio con la ficha pública de cada uno (sin correos)
create or replace function public.plan12_guild_roster(g uuid)
returns table (user_id uuid, status text, joined_at timestamptz, invited_by uuid, code text, display_name text, card jsonb)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.status, m.joined_at, m.invited_by, p.code, coalesce(p.display_name, 'Cazador'), coalesce(p.card, '{}'::jsonb)
  from plan12_guild_members m left join plan12_profiles p on p.user_id = m.user_id
  where m.guild_id = g and public.plan12_in_guild(g);
$$;
revoke all on function public.plan12_guild_roster(uuid) from public, anon;
grant execute on function public.plan12_guild_roster(uuid) to authenticated;
