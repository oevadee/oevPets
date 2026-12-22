-- A household owns its pets and everything about them. People get access by being in it.

-- Helpers for the policies. Not in public, so that the API does not offer them.
create schema private;
grant usage on schema private to authenticated;

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 40),
  -- Meals, doses and days follow this zone, wherever somebody's phone is. Such as Europe/Warsaw.
  time_zone text not null,
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index household_members_user on public.household_members (user_id);

create table public.household_invites (
  -- 8 letters and numbers, without those that look alike.
  code text primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid references public.profiles (user_id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz
);
create index household_invites_household on public.household_invites (household_id);

create function private.is_member(p_household uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = p_household and m.user_id = (select auth.uid())
  );
$$;

create function private.is_owner(p_household uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = p_household and m.user_id = (select auth.uid()) and m.role = 'owner'
  );
$$;

create function private.lives_with(p_user uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.household_members mine
    join public.household_members theirs using (household_id)
    where mine.user_id = (select auth.uid()) and theirs.user_id = p_user
  );
$$;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_invites enable row level security;
revoke all on public.households, public.household_members, public.household_invites from anon, authenticated;

-- Reading only. Every change goes through a function below. Invites cannot be read at all:
-- create_invite gives the code to the person who asked for it.
grant select on public.households, public.household_members to authenticated;
create policy "Members read" on public.households for select to authenticated
  using ((select private.is_member(id)));
create policy "Members read" on public.household_members for select to authenticated
  using ((select private.is_member(household_id)));
create policy "People of the same household read" on public.profiles for select to authenticated
  using ((select private.lives_with(user_id)));

-- Makes a household with the caller as its owner. The id comes from the app, so trying again is harmless.
create function public.create_household(p_id uuid, p_name text, p_time_zone text) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'signed out' using errcode = '28000'; end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_time_zone) then
    raise exception 'unknown time zone' using errcode = '22023';
  end if;
  if private.is_owner(p_id) then return; end if;
  insert into public.households (id, name, time_zone) values (p_id, btrim(p_name), p_time_zone);
  insert into public.household_members (household_id, user_id, role) values (p_id, me, 'owner');
end;
$$;

-- A code that lets one person in, for a week. Only owners make them.
create function public.create_invite(p_household uuid) returns table (code text, expires_at timestamptz)
language plpgsql security definer
set search_path = ''
as $$
declare
  signs constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32, so that every sign is as likely.
  made text;
begin
  if not private.is_owner(p_household) then raise exception 'not an owner' using errcode = '42501'; end if;
  select string_agg(substr(signs, get_byte(b.bytes, i) % 32 + 1, 1), '')
    into made
    from (select extensions.gen_random_bytes(8) as bytes) b, generate_series(0, 7) i;
  return query
    insert into public.household_invites as v (code, household_id, created_by)
    values (made, p_household, auth.uid())
    returning v.code, v.expires_at;
end;
$$;

-- 'ok', 'already' or 'bad-code'. Used, expired and made-up codes get the same answer.
create function public.join_household(p_code text) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  wanted text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  target uuid;
begin
  if me is null then raise exception 'signed out' using errcode = '28000'; end if;
  -- Locked, so that two people cannot use one code at the same moment.
  select i.household_id into target from public.household_invites i
    where i.code = wanted and i.used_at is null and i.expires_at > now()
    for update;
  if target is null then return 'bad-code'; end if;
  if private.is_member(target) then return 'already'; end if;
  insert into public.household_members (household_id, user_id) values (target, me);
  update public.household_invites i set used_at = now() where i.code = wanted;
  return 'ok';
end;
$$;

-- 'ok' or 'last-owner'. The caller leaves, or an owner removes somebody.
create function public.remove_from_household(p_household uuid, p_user uuid) returns text
language plpgsql security definer
set search_path = ''
as $$
begin
  if not (private.is_owner(p_household) or (p_user = auth.uid() and private.is_member(p_household))) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  -- Locked, so that two owners cannot leave at the same moment.
  perform 1 from public.households h where h.id = p_household for update;
  if not exists (
    select 1 from public.household_members m
    where m.household_id = p_household and m.role = 'owner' and m.user_id <> p_user
  ) then return 'last-owner'; end if;
  delete from public.household_members m where m.household_id = p_household and m.user_id = p_user;
  return 'ok';
end;
$$;

revoke execute on function public.create_household(uuid, text, text), public.create_invite(uuid),
  public.join_household(text), public.remove_from_household(uuid, uuid) from public, anon;
grant execute on function public.create_household(uuid, text, text), public.create_invite(uuid),
  public.join_household(text), public.remove_from_household(uuid, uuid) to authenticated;
