-- oevPets, from its own repository, moved out of public so that its tables cannot clash with those of another app.
-- Helpers for the policies are in pets_private, which the API does not offer.
create schema pets;
grant usage on schema pets to anon, authenticated, service_role;

-- 20261222210000_profiles.sql

-- One row per person: the username that others find them by, and the name they see.
-- Nobody writes here directly. save_profile below checks the username and says what is wrong with it.
create table pets.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- Always lowercase, so that Rex and rex cannot be two people. The same rule is in packages/core.
  username text not null unique check (username ~ '^[a-z0-9_.]{3,20}$'),
  display_name text not null check (display_name = btrim(display_name) and char_length(display_name) between 1 and 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table pets.profiles enable row level security;
revoke all on pets.profiles from anon, authenticated;
grant select on pets.profiles to authenticated;
create policy "Owner reads" on pets.profiles for select to authenticated
  using ((select auth.uid()) = user_id);

-- 'ok', 'taken', 'bad-username' or 'bad-name'. Makes the caller's profile, or changes it.
create function pets.save_profile(p_username text, p_display_name text) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  wanted text := lower(btrim(coalesce(p_username, '')));
  shown text := btrim(coalesce(p_display_name, ''));
begin
  if me is null then raise exception 'signed out' using errcode = '28000'; end if;
  if wanted !~ '^[a-z0-9_.]{3,20}$' then return 'bad-username'; end if;
  if char_length(shown) not between 1 and 40 then return 'bad-name'; end if;
  insert into pets.profiles (user_id, username, display_name)
  values (me, wanted, shown)
  on conflict (user_id) do update
    set username = excluded.username, display_name = excluded.display_name, updated_at = now();
  return 'ok';
exception when unique_violation then
  return 'taken';
end;
$$;
revoke execute on function pets.save_profile(text, text) from public, anon;
grant execute on function pets.save_profile(text, text) to authenticated;

-- 20261222220000_households.sql

-- A household owns its pets and everything about them. People get access by being in it.

-- Helpers for the policies. Not in public, so that the API does not offer them.
create schema pets_private;
grant usage on schema pets_private to authenticated;

create table pets.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 40),
  -- Meals, doses and days follow this zone, wherever somebody's phone is. Such as Europe/Warsaw.
  time_zone text not null,
  created_at timestamptz not null default now()
);

create table pets.household_members (
  household_id uuid not null references pets.households (id) on delete cascade,
  user_id uuid not null references pets.profiles (user_id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index household_members_user on pets.household_members (user_id);

create table pets.household_invites (
  -- 8 letters and numbers, without those that look alike.
  code text primary key,
  household_id uuid not null references pets.households (id) on delete cascade,
  created_by uuid references pets.profiles (user_id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz
);
create index household_invites_household on pets.household_invites (household_id);

create function pets_private.is_member(p_household uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from pets.household_members m
    where m.household_id = p_household and m.user_id = (select auth.uid())
  );
$$;

create function pets_private.is_owner(p_household uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from pets.household_members m
    where m.household_id = p_household and m.user_id = (select auth.uid()) and m.role = 'owner'
  );
$$;

create function pets_private.lives_with(p_user uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from pets.household_members mine
    join pets.household_members theirs using (household_id)
    where mine.user_id = (select auth.uid()) and theirs.user_id = p_user
  );
$$;
revoke execute on all functions in schema pets_private from public, anon;
grant execute on all functions in schema pets_private to authenticated;

alter table pets.households enable row level security;
alter table pets.household_members enable row level security;
alter table pets.household_invites enable row level security;
revoke all on pets.households, pets.household_members, pets.household_invites from anon, authenticated;

-- Reading only. Every change goes through a function below. Invites cannot be read at all:
-- create_invite gives the code to the person who asked for it.
grant select on pets.households, pets.household_members to authenticated;
create policy "Members read" on pets.households for select to authenticated
  using ((select pets_private.is_member(id)));
create policy "Members read" on pets.household_members for select to authenticated
  using ((select pets_private.is_member(household_id)));
create policy "People of the same household read" on pets.profiles for select to authenticated
  using ((select pets_private.lives_with(user_id)));

-- Makes a household with the caller as its owner. The id comes from the app, so trying again is harmless.
create function pets.create_household(p_id uuid, p_name text, p_time_zone text) returns void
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
  if pets_private.is_owner(p_id) then return; end if;
  insert into pets.households (id, name, time_zone) values (p_id, btrim(p_name), p_time_zone);
  insert into pets.household_members (household_id, user_id, role) values (p_id, me, 'owner');
end;
$$;

-- A code that lets one person in, for a week. Only owners make them.
create function pets.create_invite(p_household uuid) returns table (code text, expires_at timestamptz)
language plpgsql security definer
set search_path = ''
as $$
declare
  signs constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32, so that every sign is as likely.
  made text;
begin
  if not pets_private.is_owner(p_household) then raise exception 'not an owner' using errcode = '42501'; end if;
  select string_agg(substr(signs, get_byte(b.bytes, i) % 32 + 1, 1), '')
    into made
    from (select extensions.gen_random_bytes(8) as bytes) b, generate_series(0, 7) i;
  return query
    insert into pets.household_invites as v (code, household_id, created_by)
    values (made, p_household, auth.uid())
    returning v.code, v.expires_at;
end;
$$;

-- 'ok', 'already' or 'bad-code'. Used, expired and made-up codes get the same answer.
create function pets.join_household(p_code text) returns text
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
  select i.household_id into target from pets.household_invites i
    where i.code = wanted and i.used_at is null and i.expires_at > now()
    for update;
  if target is null then return 'bad-code'; end if;
  if pets_private.is_member(target) then return 'already'; end if;
  insert into pets.household_members (household_id, user_id) values (target, me);
  update pets.household_invites i set used_at = now() where i.code = wanted;
  return 'ok';
end;
$$;

-- 'ok' or 'last-owner'. The caller leaves, or an owner removes somebody.
create function pets.remove_from_household(p_household uuid, p_user uuid) returns text
language plpgsql security definer
set search_path = ''
as $$
begin
  if not (pets_private.is_owner(p_household) or (p_user = auth.uid() and pets_private.is_member(p_household))) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  -- Locked, so that two owners cannot leave at the same moment.
  perform 1 from pets.households h where h.id = p_household for update;
  if not exists (
    select 1 from pets.household_members m
    where m.household_id = p_household and m.role = 'owner' and m.user_id <> p_user
  ) then return 'last-owner'; end if;
  delete from pets.household_members m where m.household_id = p_household and m.user_id = p_user;
  return 'ok';
end;
$$;

revoke execute on function pets.create_household(uuid, text, text), pets.create_invite(uuid),
  pets.join_household(text), pets.remove_from_household(uuid, uuid) from public, anon;
grant execute on function pets.create_household(uuid, text, text), pets.create_invite(uuid),
  pets.join_household(text), pets.remove_from_household(uuid, uuid) to authenticated;

-- 20261222221000_pets.sql

create table pets.pets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references pets.households (id) on delete cascade,
  -- Which species there are, and what each can do, is in packages/core. A new one needs no migration.
  species text not null check (species ~ '^[a-z-]{2,20}$'),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 40),
  breed text not null default '' check (char_length(breed) <= 60),
  birth_date date check (birth_date > '1900-01-01'),
  -- For a pet whose birthday nobody knows.
  birth_date_estimated boolean not null default false,
  allergies text not null default '' check (char_length(allergies) <= 500),
  -- What this pet does differently from its species, such as {"walks": true} for a cat on a leash.
  modules jsonb not null default '{}' check (jsonb_typeof(modules) = 'object'),
  -- <household>/<pet>/<file> in the bucket pet-photos.
  photo_path text check (photo_path like household_id::text || '/' || id::text || '/%'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Hidden, with its history kept.
  archived_at timestamptz,
  -- Lets other tables point at a pet together with its household, so that the two always match.
  unique (household_id, id)
);

create table pets.pet_measurements (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  pet_id uuid not null,
  -- Weight in grams. Neck, chest and back in millimetres.
  kind text not null check (kind ~ '^[a-z-]{2,20}$'),
  value integer not null check (value > 0),
  measured_on date not null,
  created_by uuid default auth.uid() references pets.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (household_id, pet_id) references pets.pets (household_id, id) on delete cascade
);
create index pet_measurements_latest on pets.pet_measurements (household_id, pet_id, kind, measured_on desc);

create function pets_private.touch() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger touch before update on pets.pets for each row execute function pets_private.touch();

alter table pets.pets enable row level security;
alter table pets.pet_measurements enable row level security;
revoke all on pets.pets, pets.pet_measurements from anon, authenticated;

-- The columns say what may change. A pet or a measurement never moves to another household.
grant select on pets.pets, pets.pet_measurements to authenticated;
grant insert (id, household_id, species, name, breed, birth_date, birth_date_estimated, allergies, modules, photo_path)
  on pets.pets to authenticated;
grant update (species, name, breed, birth_date, birth_date_estimated, allergies, modules, photo_path, archived_at)
  on pets.pets to authenticated;
grant insert (id, household_id, pet_id, kind, value, measured_on) on pets.pet_measurements to authenticated;
grant update (value, measured_on, deleted_at) on pets.pet_measurements to authenticated;

create policy "Members read" on pets.pets for select to authenticated
  using ((select pets_private.is_member(household_id)));
create policy "Members add" on pets.pets for insert to authenticated
  with check ((select pets_private.is_member(household_id)));
create policy "Members change" on pets.pets for update to authenticated
  using ((select pets_private.is_member(household_id))) with check ((select pets_private.is_member(household_id)));
create policy "Members read" on pets.pet_measurements for select to authenticated
  using ((select pets_private.is_member(household_id)));
create policy "Members add" on pets.pet_measurements for insert to authenticated
  with check ((select pets_private.is_member(household_id)));
create policy "Members change" on pets.pet_measurements for update to authenticated
  using ((select pets_private.is_member(household_id))) with check ((select pets_private.is_member(household_id)));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pet-photos', 'pet-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

-- The first folder of the path is the household. A path that is no uuid belongs to nobody.
create function pets_private.is_member_of_path(p_path text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from pets.household_members m
    where m.household_id::text = split_part(p_path, '/', 1) and m.user_id = (select auth.uid())
  );
$$;
revoke execute on function pets_private.touch(), pets_private.is_member_of_path(text) from public, anon;
grant execute on function pets_private.is_member_of_path(text) to authenticated;

create policy "oevPets: Members read pet photos" on storage.objects for select to authenticated
  using (bucket_id = 'pet-photos' and pets_private.is_member_of_path(name));
create policy "oevPets: Members add pet photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'pet-photos' and pets_private.is_member_of_path(name));
create policy "oevPets: Members delete pet photos" on storage.objects for delete to authenticated
  using (bucket_id = 'pet-photos' and pets_private.is_member_of_path(name));

-- 20261222230000_walks.sql

-- Finished walks. One that is still going on is on the phone of whoever started it.
create table pets.walks (
  -- Made on the phone, so that sending a walk twice is harmless.
  id uuid primary key,
  household_id uuid not null references pets.households (id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  distance_m integer check (distance_m between 1 and 200000),
  note text not null default '' check (char_length(note) <= 500),
  walker_id uuid references pets.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (ended_at > started_at and ended_at <= started_at + interval '24 hours'),
  unique (household_id, id)
);
create index walks_latest on pets.walks (household_id, started_at desc) where deleted_at is null;

create table pets.walk_pets (
  household_id uuid not null,
  walk_id uuid not null,
  pet_id uuid not null,
  pee boolean not null default false,
  poop boolean not null default false,
  primary key (walk_id, pet_id),
  foreign key (household_id, walk_id) references pets.walks (household_id, id) on delete cascade,
  foreign key (household_id, pet_id) references pets.pets (household_id, id) on delete cascade
);
create index walk_pets_pet on pets.walk_pets (household_id, pet_id);

create trigger touch before update on pets.walks for each row execute function pets_private.touch();

alter table pets.walks enable row level security;
alter table pets.walk_pets enable row level security;
revoke all on pets.walks, pets.walk_pets from anon, authenticated;

-- Reading only. A walk and its pets change together, in the functions below.
grant select on pets.walks, pets.walk_pets to authenticated;
create policy "Members read" on pets.walks for select to authenticated
  using ((select pets_private.is_member(household_id)));
create policy "Members read" on pets.walk_pets for select to authenticated
  using ((select pets_private.is_member(household_id)));

-- Adds a walk, or changes one with `p_new` false. `p_pets` is [{"pet_id": …, "pee": true, "poop": false}].
-- A phone without a connection sends walks later, so a refusal here has its own codes: the phone keeps
-- trying after anything else, such as an expired session.
create function pets.save_walk(
  p_id uuid, p_household uuid, p_new boolean, p_started_at timestamptz, p_ended_at timestamptz,
  p_distance_m integer, p_note text, p_walker uuid, p_pets jsonb
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  before pets.walks;
begin
  if not pets_private.is_member(p_household) then raise exception 'not in this household' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_pets) is distinct from 'array' or jsonb_array_length(p_pets) = 0 then
    raise exception 'a walk needs a pet' using errcode = '22023';
  end if;

  select * into before from pets.walks w where w.id = p_id for update;
  if found and before.household_id <> p_household then
    raise exception 'another household' using errcode = 'P0001';
  end if;
  if p_new and found then return; end if; -- It arrived before, and may have been changed since.
  if not p_new and (not found or before.deleted_at is not null) then
    raise exception 'this walk was deleted' using errcode = 'P0002';
  end if;

  -- Somebody who has left stays on their old walks.
  if p_walker is not null and p_walker is distinct from before.walker_id and not exists (
    select 1 from pets.household_members m where m.household_id = p_household and m.user_id = p_walker
  ) then raise exception 'the walker is not in this household' using errcode = 'P0001'; end if;

  insert into pets.walks as w (id, household_id, started_at, ended_at, distance_m, note, walker_id)
  values (p_id, p_household, p_started_at, p_ended_at, p_distance_m, btrim(coalesce(p_note, '')), p_walker)
  on conflict (id) do update set
    started_at = excluded.started_at, ended_at = excluded.ended_at, distance_m = excluded.distance_m,
    note = excluded.note, walker_id = excluded.walker_id;
  delete from pets.walk_pets wp where wp.walk_id = p_id;
  insert into pets.walk_pets (household_id, walk_id, pet_id, pee, poop)
  select p_household, p_id, pet.pet_id, coalesce(pet.pee, false), coalesce(pet.poop, false)
  from jsonb_to_recordset(p_pets) as pet (pet_id uuid, pee boolean, poop boolean);
end;
$$;

-- Hides a walk. Deleting it again is harmless.
create function pets.delete_walk(p_id uuid) returns void
language sql security definer
set search_path = ''
as $$
  update pets.walks w set deleted_at = now()
  where w.id = p_id and w.deleted_at is null and pets_private.is_member(w.household_id);
$$;

revoke execute on function
  pets.save_walk(uuid, uuid, boolean, timestamptz, timestamptz, integer, text, uuid, jsonb),
  pets.delete_walk(uuid) from public, anon;
grant execute on function
  pets.save_walk(uuid, uuid, boolean, timestamptz, timestamptz, integer, text, uuid, jsonb),
  pets.delete_walk(uuid) to authenticated;

-- 20261223080000_food.sql

-- What the pets of a household eat. Shared, so that one pack can feed several of them.
create table pets.foods (
  id uuid primary key,
  household_id uuid not null references pets.households (id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 60),
  is_treat boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Hidden, with its history kept.
  archived_at timestamptz,
  unique (household_id, id)
);

-- A pack that was bought, or how much somebody counted. What is left is the last count, with the packs
-- since then, without what was fed since then.
create table pets.food_stock (
  id uuid primary key,
  household_id uuid not null,
  food_id uuid not null,
  kind text not null check (kind in ('pack', 'count')),
  grams integer not null check (grams between 0 and 100000 and (kind = 'count' or grams > 0)),
  created_by uuid default auth.uid() references pets.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (household_id, food_id) references pets.foods (household_id, id) on delete cascade
);
create index food_stock_latest on pets.food_stock (household_id, food_id, created_at desc);

-- A meal that a pet gets every day. `at` is the time at home.
create table pets.feeding_plans (
  id uuid primary key,
  household_id uuid not null,
  pet_id uuid not null,
  food_id uuid not null,
  at time(0) not null,
  grams integer not null check (grams between 1 and 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- What was fed keeps pointing here.
  archived_at timestamptz,
  foreign key (household_id, pet_id) references pets.pets (household_id, id) on delete cascade,
  foreign key (household_id, food_id) references pets.foods (household_id, id) on delete cascade,
  unique (household_id, id)
);
create index feeding_plans_pet on pets.feeding_plans (household_id, pet_id) where archived_at is null;

create table pets.feedings (
  -- Made on the phone, so that sending one twice is harmless.
  id uuid primary key,
  household_id uuid not null,
  pet_id uuid not null,
  food_id uuid not null,
  -- The meal it was and the day at home, or none for a treat or something extra. Two people can feed the
  -- same meal while one of them is offline. Both are kept, because the pet did eat twice.
  plan_id uuid,
  plan_day date,
  grams integer not null check (grams between 1 and 10000),
  fed_at timestamptz not null,
  fed_by uuid references pets.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check ((plan_id is null) = (plan_day is null)),
  foreign key (household_id, pet_id) references pets.pets (household_id, id) on delete cascade,
  foreign key (household_id, food_id) references pets.foods (household_id, id) on delete cascade,
  foreign key (household_id, plan_id) references pets.feeding_plans (household_id, id)
);
create index feedings_latest on pets.feedings (household_id, fed_at desc) where deleted_at is null;
create index feedings_food on pets.feedings (food_id, fed_at) where deleted_at is null;

create trigger touch before update on pets.foods for each row execute function pets_private.touch();
create trigger touch before update on pets.feeding_plans for each row execute function pets_private.touch();
create trigger touch before update on pets.feedings for each row execute function pets_private.touch();

alter table pets.foods enable row level security;
alter table pets.food_stock enable row level security;
alter table pets.feeding_plans enable row level security;
alter table pets.feedings enable row level security;
revoke all on pets.foods, pets.food_stock, pets.feeding_plans, pets.feedings from anon, authenticated;

grant select on pets.foods, pets.food_stock, pets.feeding_plans, pets.feedings to authenticated;
grant insert (id, household_id, name, is_treat) on pets.foods to authenticated;
grant update (name, is_treat, archived_at) on pets.foods to authenticated;
grant insert (id, household_id, food_id, kind, grams) on pets.food_stock to authenticated;
grant insert (id, household_id, pet_id, food_id, at, grams) on pets.feeding_plans to authenticated;
grant update (food_id, at, grams, archived_at) on pets.feeding_plans to authenticated;

create policy "Members read" on pets.foods for select to authenticated using ((select pets_private.is_member(household_id)));
create policy "Members add" on pets.foods for insert to authenticated with check ((select pets_private.is_member(household_id)));
create policy "Members change" on pets.foods for update to authenticated
  using ((select pets_private.is_member(household_id))) with check ((select pets_private.is_member(household_id)));
create policy "Members read" on pets.food_stock for select to authenticated using ((select pets_private.is_member(household_id)));
create policy "Members add" on pets.food_stock for insert to authenticated with check ((select pets_private.is_member(household_id)));
create policy "Members read" on pets.feeding_plans for select to authenticated using ((select pets_private.is_member(household_id)));
create policy "Members add" on pets.feeding_plans for insert to authenticated with check ((select pets_private.is_member(household_id)));
create policy "Members change" on pets.feeding_plans for update to authenticated
  using ((select pets_private.is_member(household_id))) with check ((select pets_private.is_member(household_id)));
-- What was fed changes in the functions below.
create policy "Members read" on pets.feedings for select to authenticated using ((select pets_private.is_member(household_id)));

-- The foods with what is left of each in grams. Null when nobody has entered a pack or a count.
-- Below zero means that more was fed than was entered.
create view pets.food_list with (security_invoker = true) as
select f.id, f.household_id, f.name, f.is_treat,
  case when start.at is not null then
    (select sum(s.grams) from pets.food_stock s where s.food_id = f.id and s.created_at >= start.at)
    - coalesce((select sum(d.grams) from pets.feedings d
        where d.food_id = f.id and d.deleted_at is null and d.fed_at >= start.at), 0)
  end::integer as left_grams
from pets.foods f
cross join lateral (
  -- The last count, or else the first pack.
  select coalesce(max(s.created_at) filter (where s.kind = 'count'), min(s.created_at)) as at
  from pets.food_stock s where s.food_id = f.id
) start
where f.archived_at is null;
revoke all on pets.food_list from anon, authenticated;
grant select on pets.food_list to authenticated;

-- Adds what a pet ate, or changes it with `p_new` false. Harmless to repeat, with its own codes for a
-- refusal, like save_walk.
create function pets.save_feeding(
  p_id uuid, p_household uuid, p_new boolean, p_pet uuid, p_food uuid, p_grams integer, p_fed_at timestamptz,
  p_fed_by uuid, p_plan uuid, p_plan_day date
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  before pets.feedings;
begin
  if not pets_private.is_member(p_household) then raise exception 'not in this household' using errcode = 'P0001'; end if;
  select * into before from pets.feedings f where f.id = p_id for update;
  if found and before.household_id <> p_household then
    raise exception 'another household' using errcode = 'P0001';
  end if;
  if p_new and found then return; end if; -- It arrived before, and may have been changed since.
  if not p_new and (not found or before.deleted_at is not null) then
    raise exception 'this was deleted' using errcode = 'P0002';
  end if;
  if p_fed_by is not null and p_fed_by is distinct from before.fed_by and not exists (
    select 1 from pets.household_members m where m.household_id = p_household and m.user_id = p_fed_by
  ) then raise exception 'the feeder is not in this household' using errcode = 'P0001'; end if;

  insert into pets.feedings as f (id, household_id, pet_id, food_id, grams, fed_at, fed_by, plan_id, plan_day)
  values (p_id, p_household, p_pet, p_food, p_grams, p_fed_at, p_fed_by, p_plan, p_plan_day)
  on conflict (id) do update set
    pet_id = excluded.pet_id, food_id = excluded.food_id, grams = excluded.grams, fed_at = excluded.fed_at,
    fed_by = excluded.fed_by, plan_id = excluded.plan_id, plan_day = excluded.plan_day;
end;
$$;

create function pets.delete_feeding(p_id uuid) returns void
language sql security definer
set search_path = ''
as $$
  update pets.feedings f set deleted_at = now()
  where f.id = p_id and f.deleted_at is null and pets_private.is_member(f.household_id);
$$;

revoke execute on function
  pets.save_feeding(uuid, uuid, boolean, uuid, uuid, integer, timestamptz, uuid, uuid, date),
  pets.delete_feeding(uuid) from public, anon;
grant execute on function
  pets.save_feeding(uuid, uuid, boolean, uuid, uuid, integer, timestamptz, uuid, uuid, date),
  pets.delete_feeding(uuid) to authenticated;

-- 20261223120000_meds.sql

-- What a pet is given. Doses are the words of the label or the vet: nothing here reads them.
create table pets.medicines (
  id uuid primary key,
  household_id uuid not null,
  pet_id uuid not null,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 60),
  note text check (note = btrim(note) and char_length(note) between 1 and 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- No longer given, with its history kept.
  archived_at timestamptz,
  foreign key (household_id, pet_id) references pets.pets (household_id, id) on delete cascade,
  unique (household_id, id)
);
create index medicines_pet on pets.medicines (household_id, pet_id);

-- When a medicine is given. A changed schedule is a new row and the old one ends, so that what was planned
-- in the past stays true.
create table pets.med_schedules (
  id uuid primary key,
  household_id uuid not null,
  medicine_id uuid not null,
  dose text not null check (dose = btrim(dose) and char_length(dose) between 1 and 100),
  -- Every so many days, weeks or months from the first day on. A month without that day uses its last one.
  -- Weeks and months are apart because 12 weeks are not 3 months.
  repeat text not null check (repeat in ('days', 'weeks', 'months', 'as_needed')),
  every integer not null default 1 check (every between 1 and 99),
  -- The times at home. None when it is given as needed.
  times time(0)[] not null,
  starts_on date not null,
  -- The last day. The day before the first one means that it never began.
  ends_on date,
  -- Nothing is due before this moment.
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on - 1),
  check (array_position(times, null) is null and cardinality(times) between 0 and 8 and (repeat = 'as_needed') = (cardinality(times) = 0)),
  foreign key (household_id, medicine_id) references pets.medicines (household_id, id) on delete cascade,
  unique (household_id, medicine_id, id)
);
create index med_schedules_medicine on pets.med_schedules (household_id, medicine_id);

-- What was given or skipped. Due, late and missed are worked out by the apps and never stored.
create table pets.doses (
  -- Made on the phone, so that sending one twice is harmless.
  id uuid primary key,
  household_id uuid not null,
  medicine_id uuid not null,
  -- The planned dose it was, by the day and time at home. None when it was given as needed.
  schedule_id uuid,
  slot_day date,
  slot_time time(0),
  -- As it was at that time.
  dose text not null check (dose = btrim(dose) and char_length(dose) between 1 and 100),
  status text not null check (status in ('given', 'skipped')),
  at timestamptz not null,
  given_by uuid references pets.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check ((schedule_id is null) = (slot_day is null) and (schedule_id is null) = (slot_time is null)),
  foreign key (household_id, medicine_id) references pets.medicines (household_id, id) on delete cascade,
  foreign key (household_id, medicine_id, schedule_id) references pets.med_schedules (household_id, medicine_id, id)
);
create index doses_latest on pets.doses (household_id, at desc) where deleted_at is null;
-- Not unique: two phones without a connection can both have given it, and hiding that would be dangerous.
create index doses_slot on pets.doses (schedule_id, slot_day, slot_time) where deleted_at is null;

create trigger touch before update on pets.medicines for each row execute function pets_private.touch();
create trigger touch before update on pets.doses for each row execute function pets_private.touch();

alter table pets.medicines enable row level security;
alter table pets.med_schedules enable row level security;
alter table pets.doses enable row level security;
revoke all on pets.medicines, pets.med_schedules, pets.doses from anon, authenticated;

grant select on pets.medicines, pets.med_schedules, pets.doses to authenticated;
grant insert (id, household_id, pet_id, name, note) on pets.medicines to authenticated;
grant update (name, note, archived_at) on pets.medicines to authenticated;
grant insert (id, household_id, medicine_id, dose, repeat, every, times, starts_on, ends_on) on pets.med_schedules to authenticated;
grant update (ends_on) on pets.med_schedules to authenticated;

create policy "Members read" on pets.medicines for select to authenticated using ((select pets_private.is_member(household_id)));
create policy "Members add" on pets.medicines for insert to authenticated with check ((select pets_private.is_member(household_id)));
create policy "Members change" on pets.medicines for update to authenticated
  using ((select pets_private.is_member(household_id))) with check ((select pets_private.is_member(household_id)));
create policy "Members read" on pets.med_schedules for select to authenticated using ((select pets_private.is_member(household_id)));
create policy "Members add" on pets.med_schedules for insert to authenticated with check ((select pets_private.is_member(household_id)));
create policy "Members change" on pets.med_schedules for update to authenticated
  using ((select pets_private.is_member(household_id))) with check ((select pets_private.is_member(household_id)));
-- Doses change in the functions below.
create policy "Members read" on pets.doses for select to authenticated using ((select pets_private.is_member(household_id)));

-- Ends a schedule the day before the new one begins, both or neither. Harmless to repeat.
create function pets.change_schedule(
  p_old uuid, p_id uuid, p_dose text, p_repeat text, p_every integer, p_times time[], p_starts_on date, p_ends_on date
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  old pets.med_schedules;
begin
  select * into old from pets.med_schedules s where s.id = p_old for update;
  if not found or not pets_private.is_member(old.household_id) then
    raise exception 'no such schedule' using errcode = 'P0002';
  end if;
  if exists (select 1 from pets.med_schedules s where s.id = p_id and s.medicine_id = old.medicine_id) then return; end if;
  -- That day would plan the same dose again.
  if exists (
    select 1 from pets.doses d where d.schedule_id = p_old and d.slot_day >= p_starts_on and d.deleted_at is null
  ) then raise exception 'a dose is logged on that day' using errcode = 'P0001'; end if;

  update pets.med_schedules s
  set ends_on = greatest(s.starts_on - 1, least(s.ends_on, p_starts_on - 1)) where s.id = p_old;
  insert into pets.med_schedules (id, household_id, medicine_id, dose, repeat, every, times, starts_on, ends_on)
  values (p_id, old.household_id, old.medicine_id, p_dose, p_repeat, p_every, p_times, p_starts_on, p_ends_on);
end;
$$;

-- Logs a dose, or changes it with `p_new` false. When somebody already logged the same planned dose, it logs
-- nothing and returns that one. With `p_offline` the dose was given without a connection: it did happen, so
-- it is kept beside the other. Harmless to repeat, with its own codes for a refusal, like save_walk.
create function pets.save_dose(
  p_id uuid, p_household uuid, p_new boolean, p_offline boolean, p_medicine uuid, p_schedule uuid, p_day date,
  p_time time, p_dose text, p_status text, p_at timestamptz, p_by uuid
) returns setof pets.doses
language plpgsql security definer
set search_path = ''
as $$
declare
  before pets.doses;
begin
  if not pets_private.is_member(p_household) then raise exception 'not in this household' using errcode = 'P0001'; end if;
  -- One at a time for each medicine, so that two phones cannot both be first.
  perform 1 from pets.medicines m where m.id = p_medicine and m.household_id = p_household for update;
  select * into before from pets.doses d where d.id = p_id for update;
  if found and before.household_id <> p_household then
    raise exception 'another household' using errcode = 'P0001';
  end if;
  if p_new and before.id is not null then return; end if; -- It arrived before, and may have been changed since.
  if not p_new and (before.id is null or before.deleted_at is not null) then
    raise exception 'this was deleted' using errcode = 'P0002';
  end if;
  if p_by is not null and p_by is distinct from before.given_by and not exists (
    select 1 from pets.household_members m where m.household_id = p_household and m.user_id = p_by
  ) then raise exception 'that person is not in this household' using errcode = 'P0001'; end if;

  if not p_new then
    -- The planned dose that it was stays.
    update pets.doses d set status = p_status, at = p_at, given_by = p_by where d.id = p_id;
    return;
  end if;
  if not p_offline and p_schedule is not null then
    return query select * from pets.doses d
      where d.household_id = p_household and d.medicine_id = p_medicine
        and d.schedule_id = p_schedule and d.slot_day = p_day and d.slot_time = p_time and d.deleted_at is null
      order by d.at limit 1;
    if found then return; end if;
  end if;
  insert into pets.doses (id, household_id, medicine_id, schedule_id, slot_day, slot_time, dose, status, at, given_by)
  values (p_id, p_household, p_medicine, p_schedule, p_day, p_time, p_dose, p_status, p_at, p_by);
end;
$$;

create function pets.delete_dose(p_id uuid) returns void
language sql security definer
set search_path = ''
as $$
  update pets.doses d set deleted_at = now()
  where d.id = p_id and d.deleted_at is null and pets_private.is_member(d.household_id);
$$;

revoke execute on function
  pets.change_schedule(uuid, uuid, text, text, integer, time[], date, date),
  pets.save_dose(uuid, uuid, boolean, boolean, uuid, uuid, date, time, text, text, timestamptz, uuid),
  pets.delete_dose(uuid) from public, anon;
grant execute on function
  pets.change_schedule(uuid, uuid, text, text, integer, time[], date, date),
  pets.save_dose(uuid, uuid, boolean, boolean, uuid, uuid, date, time, text, text, timestamptz, uuid),
  pets.delete_dose(uuid) to authenticated;

-- 20261223200000_items.sql

-- Toys, gear and bedding, which pets use them, when they were washed and whether they still fit.
create table pets.items (
  id uuid primary key,
  household_id uuid not null references pets.households (id) on delete cascade,
  kind text not null check (kind in ('toy', 'gear', 'bedding')),
  -- Such as collar. Which types there are for a species is in packages/core.
  gear_type text check (gear_type ~ '^[a-z-]{2,20}$'),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 60),
  material text not null default '' check (material = btrim(material) and char_length(material) <= 60),
  size text not null default '' check (size = btrim(size) and char_length(size) <= 40),
  washable boolean not null,
  -- How often to wash it and to check that it fits. Null when nobody wants to be told.
  wash_days integer check (wash_days between 1 and 365),
  fit_days integer check (fit_days between 1 and 365),
  -- <household>/<item>/<file> in the bucket pet-photos.
  photo_path text check (photo_path like household_id::text || '/' || id::text || '/%'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Worn out or lost, with its history kept.
  retired_at timestamptz,
  check ((kind = 'gear') = (gear_type is not null)),
  check (washable or wash_days is null),
  check (kind = 'gear' or fit_days is null),
  unique (household_id, id)
);

create table pets.item_pets (
  household_id uuid not null,
  item_id uuid not null,
  pet_id uuid not null,
  primary key (item_id, pet_id),
  foreign key (household_id, item_id) references pets.items (household_id, id) on delete cascade,
  foreign key (household_id, pet_id) references pets.pets (household_id, id) on delete cascade
);
create index item_pets_item on pets.item_pets (household_id, item_id);
create index item_pets_pet on pets.item_pets (household_id, pet_id);

-- One load of laundry, with everything that was in it.
create table pets.washes (
  -- Made on the phone, so that sending one twice is harmless.
  id uuid primary key,
  household_id uuid not null references pets.households (id) on delete cascade,
  washed_on date not null,
  washed_by uuid references pets.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (household_id, id)
);
create index washes_latest on pets.washes (household_id, washed_on desc) where deleted_at is null;

create table pets.wash_items (
  household_id uuid not null,
  wash_id uuid not null,
  item_id uuid not null,
  primary key (wash_id, item_id),
  foreign key (household_id, wash_id) references pets.washes (household_id, id) on delete cascade,
  foreign key (household_id, item_id) references pets.items (household_id, id) on delete cascade
);
create index wash_items_wash on pets.wash_items (household_id, wash_id);
create index wash_items_item on pets.wash_items (household_id, item_id);

create table pets.fit_checks (
  id uuid primary key,
  household_id uuid not null,
  item_id uuid not null,
  pet_id uuid not null,
  checked_on date not null,
  result text not null check (result in ('good', 'tight', 'loose')),
  created_by uuid default auth.uid() references pets.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (household_id, item_id) references pets.items (household_id, id) on delete cascade,
  foreign key (household_id, pet_id) references pets.pets (household_id, id) on delete cascade
);
create index fit_checks_item on pets.fit_checks (household_id, item_id, checked_on desc);
create index fit_checks_pet on pets.fit_checks (household_id, pet_id);

create trigger touch before update on pets.items for each row execute function pets_private.touch();

alter table pets.items enable row level security;
alter table pets.item_pets enable row level security;
alter table pets.washes enable row level security;
alter table pets.wash_items enable row level security;
alter table pets.fit_checks enable row level security;
revoke all on pets.items, pets.item_pets, pets.washes, pets.wash_items, pets.fit_checks from anon, authenticated;

grant select on pets.items, pets.item_pets, pets.washes, pets.wash_items, pets.fit_checks to authenticated;
-- The rest of an item changes together with its pets, in save_item.
grant update (photo_path, retired_at) on pets.items to authenticated;
grant insert (id, household_id, item_id, pet_id, checked_on, result) on pets.fit_checks to authenticated;
grant update (deleted_at) on pets.fit_checks to authenticated;

create policy "Members read" on pets.items for select to authenticated using ((select pets_private.is_member(household_id)));
create policy "Members change" on pets.items for update to authenticated
  using ((select pets_private.is_member(household_id))) with check ((select pets_private.is_member(household_id)));
create policy "Members read" on pets.item_pets for select to authenticated using ((select pets_private.is_member(household_id)));
create policy "Members read" on pets.washes for select to authenticated using ((select pets_private.is_member(household_id)));
create policy "Members read" on pets.wash_items for select to authenticated using ((select pets_private.is_member(household_id)));
create policy "Members read" on pets.fit_checks for select to authenticated using ((select pets_private.is_member(household_id)));
create policy "Members add" on pets.fit_checks for insert to authenticated with check ((select pets_private.is_member(household_id)));
create policy "Members change" on pets.fit_checks for update to authenticated
  using ((select pets_private.is_member(household_id))) with check ((select pets_private.is_member(household_id)));

-- Adds an item with the pets that use it, or changes both with `p_new` false. Harmless to repeat.
create function pets.save_item(
  p_id uuid, p_household uuid, p_new boolean, p_kind text, p_gear_type text, p_name text, p_material text,
  p_size text, p_washable boolean, p_wash_days integer, p_fit_days integer, p_pets uuid[]
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  before pets.items;
begin
  if not pets_private.is_member(p_household) then raise exception 'not in this household' using errcode = 'P0001'; end if;
  if coalesce(cardinality(p_pets), 0) = 0 then raise exception 'an item needs a pet' using errcode = '22023'; end if;
  select * into before from pets.items i where i.id = p_id for update;
  if found and before.household_id <> p_household then
    raise exception 'another household' using errcode = 'P0001';
  end if;
  if p_new and found then return; end if; -- It arrived before, and may have been changed since.
  if not p_new and not found then raise exception 'no such item' using errcode = 'P0002'; end if;

  insert into pets.items as i
    (id, household_id, kind, gear_type, name, material, size, washable, wash_days, fit_days)
  values (p_id, p_household, p_kind, p_gear_type, btrim(p_name), btrim(coalesce(p_material, '')),
    btrim(coalesce(p_size, '')), p_washable, p_wash_days, p_fit_days)
  on conflict (id) do update set
    kind = excluded.kind, gear_type = excluded.gear_type, name = excluded.name, material = excluded.material,
    size = excluded.size, washable = excluded.washable, wash_days = excluded.wash_days, fit_days = excluded.fit_days;
  delete from pets.item_pets ip where ip.item_id = p_id;
  insert into pets.item_pets (household_id, item_id, pet_id)
  select distinct p_household, p_id, pet from unnest(p_pets) pet;
end;
$$;

-- Logs a load of laundry. Harmless to repeat, with its own codes for a refusal, like save_walk.
create function pets.save_wash(p_id uuid, p_household uuid, p_washed_on date, p_washed_by uuid, p_items uuid[])
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  before pets.washes;
begin
  if not pets_private.is_member(p_household) then raise exception 'not in this household' using errcode = 'P0001'; end if;
  if coalesce(cardinality(p_items), 0) = 0 then raise exception 'a wash needs an item' using errcode = '22023'; end if;
  -- One day more, as it is tomorrow somewhere already.
  if p_washed_on > (now() at time zone 'utc')::date + 1 then
    raise exception 'a wash cannot be in the future' using errcode = '22023';
  end if;
  select * into before from pets.washes w where w.id = p_id for update;
  if found and before.household_id <> p_household then
    raise exception 'another household' using errcode = 'P0001';
  end if;
  if found then return; end if; -- It arrived before.
  if p_washed_by is not null and not exists (
    select 1 from pets.household_members m where m.household_id = p_household and m.user_id = p_washed_by
  ) then raise exception 'that person is not in this household' using errcode = 'P0001'; end if;

  insert into pets.washes (id, household_id, washed_on, washed_by) values (p_id, p_household, p_washed_on, p_washed_by);
  insert into pets.wash_items (household_id, wash_id, item_id)
  select distinct p_household, p_id, item from unnest(p_items) item;
end;
$$;

create function pets.delete_wash(p_id uuid) returns void
language sql security definer
set search_path = ''
as $$
  update pets.washes w set deleted_at = now()
  where w.id = p_id and w.deleted_at is null and pets_private.is_member(w.household_id);
$$;

revoke execute on function
  pets.save_item(uuid, uuid, boolean, text, text, text, text, text, boolean, integer, integer, uuid[]),
  pets.save_wash(uuid, uuid, date, uuid, uuid[]),
  pets.delete_wash(uuid) from public, anon;
grant execute on function
  pets.save_item(uuid, uuid, boolean, text, text, text, text, text, boolean, integer, integer, uuid[]),
  pets.save_wash(uuid, uuid, date, uuid, uuid[]),
  pets.delete_wash(uuid) to authenticated;

-- 20261223220000_account_data.sql

-- Taking everything along, and leaving for good.

-- Everything that the caller may read, as one object with a list for each table. Without `security definer`,
-- so the access rules decide. A new table is in it by itself.
create function pets.export_data() returns jsonb
language plpgsql stable
set search_path = ''
as $$
declare
  everything jsonb := '{}';
  name text;
  found_rows jsonb;
begin
  for name in
    select c.relname from pg_catalog.pg_class c
    where c.relnamespace = 'pets'::regnamespace and c.relkind = 'r' and has_table_privilege(c.oid, 'select')
    order by c.relname
  loop
    execute format('select coalesce(jsonb_agg(to_jsonb(r)), ''[]'') from pets.%I r', name) into found_rows;
    everything := everything || jsonb_build_object(name, found_rows);
  end loop;
  return everything;
end;
$$;

-- Deletes the caller's account. A household of only them goes with everything in it. A household with others
-- stays, with what the caller logged but without their name, and gets a new owner if it would have none.
-- The app deletes the photos before, as SQL may not. The same rules, in words, are in packages/core.
create function pets.delete_account() returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'signed out' using errcode = '28000'; end if;
  -- Locked, so that nobody joins or leaves at the same moment.
  perform 1 from pets.households h
    where h.id in (select m.household_id from pets.household_members m where m.user_id = me)
    order by h.id for update;

  delete from pets.households h
  where exists (select 1 from pets.household_members m where m.household_id = h.id and m.user_id = me)
    and not exists (select 1 from pets.household_members m where m.household_id = h.id and m.user_id <> me);

  -- Whoever has been there longest.
  update pets.household_members heir set role = 'owner'
  from (
    select distinct on (m.household_id) m.household_id, m.user_id
    from pets.household_members m
    where m.user_id <> me
      and exists (select 1 from pets.household_members mine where mine.household_id = m.household_id and mine.user_id = me)
      and not exists (
        select 1 from pets.household_members o
        where o.household_id = m.household_id and o.role = 'owner' and o.user_id <> me
      )
    order by m.household_id, m.joined_at, m.user_id
  ) next
  where heir.household_id = next.household_id and heir.user_id = next.user_id;

  delete from auth.users u where u.id = me;
end;
$$;

revoke execute on function pets.export_data(), pets.delete_account() from public, anon;
grant execute on function pets.export_data(), pets.delete_account() to authenticated;

-- 20261224090000_friends.sql

-- Friends. One asks by username, the other accepts. A friend is not a member of the household: they see only the
-- pets that somebody chose to show, and of those no more than friend_pets returns.

create table pets.friendships (
  requester uuid not null references pets.profiles (user_id) on delete cascade,
  addressee uuid not null references pets.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  -- Null while the request is open.
  accepted_at timestamptz,
  primary key (requester, addressee),
  check (requester <> addressee)
);
-- One for each pair, whoever asked.
create unique index friendships_pair on pets.friendships (least(requester, addressee), greatest(requester, addressee));
create index friendships_addressee on pets.friendships (addressee);

create table pets.blocks (
  blocker uuid not null references pets.profiles (user_id) on delete cascade,
  blocked uuid not null references pets.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index blocks_blocked on pets.blocks (blocked);

-- The pets that somebody shows to their friends. Each member of a household decides for their own friends.
create table pets.shown_pets (
  user_id uuid not null default auth.uid(),
  household_id uuid not null,
  pet_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, pet_id),
  -- Leaving the household ends it.
  foreign key (household_id, user_id) references pets.household_members (household_id, user_id) on delete cascade,
  foreign key (household_id, pet_id) references pets.pets (household_id, id) on delete cascade
);
create index shown_pets_pet on pets.shown_pets (household_id, pet_id);
create index shown_pets_member on pets.shown_pets (household_id, user_id);

create function pets_private.is_friend(p_user uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from pets.friendships f
    where f.accepted_at is not null
      and least(f.requester, f.addressee) = least((select auth.uid()), p_user)
      and greatest(f.requester, f.addressee) = greatest((select auth.uid()), p_user)
  );
$$;

-- Only the photo that the pet has now, not older ones or those of things.
create function pets_private.is_photo_of_shown_pet(p_path text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from pets.pets p
    join pets.shown_pets s on s.household_id = p.household_id and s.pet_id = p.id
    where p.photo_path = p_path and p.archived_at is null and pets_private.is_friend(s.user_id)
  );
$$;
create index pets_photo on pets.pets (photo_path) where photo_path is not null;
revoke execute on function pets_private.is_friend(uuid), pets_private.is_photo_of_shown_pet(text) from public, anon;
grant execute on function pets_private.is_friend(uuid), pets_private.is_photo_of_shown_pet(text) to authenticated;

create policy "oevPets: Friends read photos of shown pets" on storage.objects for select to authenticated
  using (bucket_id = 'pet-photos' and pets_private.is_photo_of_shown_pet(name));

alter table pets.friendships enable row level security;
alter table pets.blocks enable row level security;
alter table pets.shown_pets enable row level security;
revoke all on pets.friendships, pets.blocks, pets.shown_pets from anon, authenticated;

grant select on pets.friendships, pets.blocks to authenticated;
create policy "Both sides read" on pets.friendships for select to authenticated
  using ((select auth.uid()) in (requester, addressee));
create policy "Owner reads" on pets.blocks for select to authenticated using ((select auth.uid()) = blocker);

grant select, delete on pets.shown_pets to authenticated;
grant insert (household_id, pet_id) on pets.shown_pets to authenticated;
create policy "Owner reads" on pets.shown_pets for select to authenticated using ((select auth.uid()) = user_id);
create policy "Members show" on pets.shown_pets for insert to authenticated
  with check ((select auth.uid()) = user_id and (select pets_private.is_member(household_id)));
create policy "Owner hides" on pets.shown_pets for delete to authenticated using ((select auth.uid()) = user_id);

-- Friends, open requests both ways, and people the caller blocked. Whoever blocked the caller is not in it.
create function pets.my_friends() returns table (user_id uuid, username text, display_name text, state text)
language sql stable security definer
set search_path = ''
as $$
  select p.user_id, p.username, p.display_name, known.state
  from (
    select case when f.requester = auth.uid() then f.addressee else f.requester end as user_id,
      case when f.accepted_at is not null then 'friend' when f.requester = auth.uid() then 'sent' else 'received' end as state
    from pets.friendships f where auth.uid() in (f.requester, f.addressee)
    union all
    select b.blocked, 'blocked' from pets.blocks b where b.blocker = auth.uid()
  ) known
  join pets.profiles p using (user_id)
  order by lower(p.display_name), p.username;
$$;

-- What friends show the caller. Never more than a name, the species, the breed and a photo.
create function pets.friend_pets()
returns table (friend_id uuid, id uuid, name text, species text, breed text, photo_path text)
language sql stable security definer
set search_path = ''
as $$
  select s.user_id, p.id, p.name, p.species, p.breed, p.photo_path
  from pets.shown_pets s
  join pets.pets p on p.household_id = s.household_id and p.id = s.pet_id
  where p.archived_at is null and pets_private.is_friend(s.user_id)
  order by p.name;
$$;

-- 'sent', 'friend', 'unknown', 'blocked' or 'too-many'. When the other side asked already, this accepts. Somebody
-- who blocked the caller looks like nobody. The whole username is needed, so that nobody can look through the accounts.
create function pets.request_friend(p_username text) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  other uuid;
  found_one pets.friendships;
begin
  if me is null then raise exception 'signed out' using errcode = '28000'; end if;
  -- One at a time for each caller, so that the count below holds.
  perform pg_advisory_xact_lock(hashtextextended('request_friend:' || me, 0));
  select p.user_id into other from pets.profiles p where p.username = lower(btrim(coalesce(p_username, '')));
  if other is null or other = me
    or not exists (select 1 from pets.profiles p where p.user_id = me)
    or exists (select 1 from pets.blocks b where b.blocker = other and b.blocked = me) then return 'unknown'; end if;
  if exists (select 1 from pets.blocks b where b.blocker = me and b.blocked = other) then return 'blocked'; end if;

  select * into found_one from pets.friendships f
    where least(f.requester, f.addressee) = least(me, other) and greatest(f.requester, f.addressee) = greatest(me, other)
    for update;
  if found_one.accepted_at is not null then return 'friend'; end if;
  if found_one.requester = me then return 'sent'; end if;
  if found_one.requester = other then
    update pets.friendships f set accepted_at = now() where f.requester = other and f.addressee = me;
    return 'friend';
  end if;
  if (select count(*) from pets.friendships f where f.requester = me and f.accepted_at is null) >= 50 then return 'too-many'; end if;
  -- Both may ask at the same moment. The other request then stays, to be accepted.
  insert into pets.friendships (requester, addressee) values (me, other) on conflict do nothing;
  return 'sent';
end;
$$;

-- 'friend', or 'gone' when the request was taken back.
create function pets.accept_friend(p_user uuid) returns text
language plpgsql security definer
set search_path = ''
as $$
begin
  update pets.friendships f set accepted_at = coalesce(f.accepted_at, now())
    where f.requester = p_user and f.addressee = auth.uid();
  return case when found then 'friend' else 'gone' end;
end;
$$;

-- Ends a friendship, declines a request or takes one back. The other side is not told.
create function pets.remove_friend(p_user uuid) returns void
language sql security definer
set search_path = ''
as $$
  delete from pets.friendships f
  where least(f.requester, f.addressee) = least(auth.uid(), p_user)
    and greatest(f.requester, f.addressee) = greatest(auth.uid(), p_user);
$$;

-- Ends what there was between the two, and keeps the other side from asking again. They are not told.
create function pets.block_person(p_user uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'signed out' using errcode = '28000'; end if;
  insert into pets.blocks (blocker, blocked) values (auth.uid(), p_user) on conflict do nothing;
  perform pets.remove_friend(p_user);
end;
$$;

create function pets.unblock_person(p_user uuid) returns void
language sql security definer
set search_path = ''
as $$
  delete from pets.blocks b where b.blocker = auth.uid() and b.blocked = p_user;
$$;

revoke execute on function pets.my_friends(), pets.friend_pets(), pets.request_friend(text), pets.accept_friend(uuid),
  pets.remove_friend(uuid), pets.block_person(uuid), pets.unblock_person(uuid) from public, anon;
grant execute on function pets.my_friends(), pets.friend_pets(), pets.request_friend(text), pets.accept_friend(uuid),
  pets.remove_friend(uuid), pets.block_person(uuid), pets.unblock_person(uuid) to authenticated;

-- 20261224120000_posts.sql

-- Walks and photos that somebody chose to share with their friends, with hearts and comments. A post holds a copy of
-- what was shared, so friends never read the tables of a household.

create table pets.posts (
  -- Made in the app, so that sending a post twice is harmless.
  id uuid primary key,
  user_id uuid not null references pets.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  body text not null default '' check (char_length(body) <= 500),
  -- <user>/<post>.jpg in the bucket pets-posts.
  photo_path text,
  -- Of a walk: the day, without the time, as that would tell when nobody is home.
  walk_id uuid references pets.walks (id) on delete set null,
  walk_day date,
  walk_minutes integer,
  walk_distance_m integer,
  pet_names text[] not null default '{}',
  check (photo_path is not null or walk_day is not null),
  check ((walk_day is null) = (walk_minutes is null)),
  unique (user_id, walk_id)
);
create index posts_latest on pets.posts (user_id, created_at desc);
create index posts_walk on pets.posts (walk_id) where walk_id is not null;
create index posts_photo on pets.posts (photo_path) where photo_path is not null;

create table pets.hearts (
  post_id uuid not null references pets.posts (id) on delete cascade,
  user_id uuid not null references pets.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index hearts_user on pets.hearts (user_id);

create table pets.comments (
  id uuid primary key,
  post_id uuid not null references pets.posts (id) on delete cascade,
  user_id uuid not null references pets.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  body text not null check (char_length(btrim(body)) between 1 and 500)
);
create index comments_post on pets.comments (post_id, created_at);
create index comments_user on pets.comments (user_id);

-- Read by whoever runs the app, in the Supabase dashboard. Without foreign keys to the post and the comment, and with a
-- copy of the words, so that deleting those does not hide what was reported.
create table pets.reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  reporter uuid references pets.profiles (user_id) on delete set null,
  author uuid references pets.profiles (user_id) on delete set null,
  post_id uuid not null,
  comment_id uuid,
  reason text not null check (reason in ('spam', 'unkind', 'harmful', 'other')),
  body text not null,
  photo_path text,
  unique nulls not distinct (reporter, post_id, comment_id)
);
create index reports_author on pets.reports (author);

alter table pets.posts enable row level security;
alter table pets.hearts enable row level security;
alter table pets.comments enable row level security;
alter table pets.reports enable row level security;
revoke all on pets.posts, pets.hearts, pets.comments, pets.reports from anon, authenticated;
-- Only one's own, for the export. Friends read through the functions below.
grant select on pets.posts, pets.hearts, pets.comments, pets.reports to authenticated;
create policy "Owner reads" on pets.posts for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner reads" on pets.hearts for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner reads" on pets.comments for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner reads" on pets.reports for select to authenticated using ((select auth.uid()) = reporter);

-- The caller's own, and those of friends that the caller did not report.
create function pets_private.can_see_post(p_post uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from pets.posts p
    where p.id = p_post and (
      p.user_id = (select auth.uid())
      or (
        pets_private.is_friend(p.user_id)
        and not exists (
          select 1 from pets.reports r
          where r.reporter = (select auth.uid()) and r.post_id = p.id and r.comment_id is null
        )
      )
    )
  );
$$;

-- Two people who comment on the same friend may have blocked each other.
create function pets_private.is_blocked(p_user uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from pets.blocks b
    where (b.blocker = (select auth.uid()) and b.blocked = p_user) or (b.blocker = p_user and b.blocked = (select auth.uid()))
  );
$$;

create function pets_private.can_see_comment(p_comment uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from pets.comments c
    where c.id = p_comment and pets_private.can_see_post(c.post_id) and not pets_private.is_blocked(c.user_id)
      and not exists (select 1 from pets.reports r where r.reporter = (select auth.uid()) and r.comment_id = c.id)
  );
$$;

create function pets_private.is_photo_of_seen_post(p_path text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from pets.posts p where p.photo_path = p_path and pets_private.can_see_post(p.id));
$$;
revoke execute on function pets_private.can_see_post(uuid), pets_private.is_blocked(uuid), pets_private.can_see_comment(uuid),
  pets_private.is_photo_of_seen_post(text) from public, anon;
grant execute on function pets_private.is_photo_of_seen_post(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pets-posts', 'pets-posts', false, 5242880, array['image/jpeg']);
create policy "oevPets: Owner reads post photos" on storage.objects for select to authenticated
  using (bucket_id = 'pets-posts' and split_part(name, '/', 1) = (select auth.uid())::text);
create policy "oevPets: Friends read post photos" on storage.objects for select to authenticated
  using (bucket_id = 'pets-posts' and pets_private.is_photo_of_seen_post(name));
create policy "oevPets: Owner adds post photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'pets-posts' and split_part(name, '/', 1) = (select auth.uid())::text);
create policy "oevPets: Owner deletes post photos" on storage.objects for delete to authenticated
  using (bucket_id = 'pets-posts' and split_part(name, '/', 1) = (select auth.uid())::text);

-- Shares a photo, a walk or both. The photo is in the bucket before. What friends see of the walk is copied here, so
-- the app cannot send more than that. Harmless to repeat, also for a walk that is shared already.
create function pets.share_post(p_id uuid, p_body text, p_photo boolean, p_walk uuid default null) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  walk pets.walks;
begin
  if me is null then raise exception 'signed out' using errcode = '28000'; end if;
  -- One at a time for each caller, so that the count below holds.
  perform pg_advisory_xact_lock(hashtextextended('share_post:' || me, 0));
  if exists (select 1 from pets.posts p where p.user_id = me and (p.id = p_id or p.walk_id = p_walk)) then return; end if;
  if (select count(*) from pets.posts p where p.user_id = me and p.created_at > now() - interval '1 day') >= 50 then
    raise exception 'too many posts' using errcode = 'P0001';
  end if;
  if p_walk is not null then
    select * into walk from pets.walks w where w.id = p_walk and w.deleted_at is null and pets_private.is_member(w.household_id);
    if not found then raise exception 'no such walk' using errcode = 'P0002'; end if;
  end if;
  insert into pets.posts (id, user_id, body, photo_path, walk_id, walk_day, walk_minutes, walk_distance_m, pet_names)
  values (
    p_id, me, btrim(coalesce(p_body, '')), case when p_photo then me || '/' || p_id || '.jpg' end, walk.id,
    (select (walk.started_at at time zone h.time_zone)::date from pets.households h where h.id = walk.household_id),
    case when walk.id is not null then greatest(1, round(extract(epoch from walk.ended_at - walk.started_at) / 60)) end,
    walk.distance_m,
    array(
      select p.name from pets.walk_pets wp join pets.pets p on p.household_id = wp.household_id and p.id = wp.pet_id
      where wp.walk_id = walk.id order by p.name
    )
  );
end;
$$;

-- With its hearts and comments. The app deletes the photo.
create function pets.delete_post(p_id uuid) returns void
language sql security definer
set search_path = ''
as $$
  delete from pets.posts p where p.id = p_id and p.user_id = auth.uid();
$$;

-- What the caller and their friends shared, newest first, from before a moment.
create function pets.feed(p_before timestamptz default null)
returns table (
  id uuid, user_id uuid, username text, display_name text, created_at timestamptz, body text, photo_path text,
  walk_day date, walk_minutes integer, walk_distance_m integer, pet_names text[], hearts integer, hearted boolean, comments integer
)
language sql stable security definer
set search_path = ''
as $$
  select p.id, p.user_id, a.username, a.display_name, p.created_at, p.body, p.photo_path,
    p.walk_day, p.walk_minutes, p.walk_distance_m, p.pet_names,
    (select count(*)::integer from pets.hearts h where h.post_id = p.id),
    exists (select 1 from pets.hearts h where h.post_id = p.id and h.user_id = auth.uid()),
    (select count(*)::integer from pets.comments c where c.post_id = p.id and pets_private.can_see_comment(c.id))
  from pets.posts p
  join pets.profiles a using (user_id)
  where (p_before is null or p.created_at < p_before) and pets_private.can_see_post(p.id)
  order by p.created_at desc
  limit 20;
$$;

create function pets.set_heart(p_post uuid, p_on boolean) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not pets_private.can_see_post(p_post) then raise exception 'no such post' using errcode = 'P0002'; end if;
  if p_on then
    insert into pets.hearts (post_id, user_id) values (p_post, auth.uid()) on conflict do nothing;
  else
    delete from pets.hearts h where h.post_id = p_post and h.user_id = auth.uid();
  end if;
end;
$$;

-- Oldest first.
create function pets.post_comments(p_post uuid)
returns table (id uuid, user_id uuid, username text, display_name text, created_at timestamptz, body text)
language sql stable security definer
set search_path = ''
as $$
  select c.id, c.user_id, a.username, a.display_name, c.created_at, c.body
  from pets.comments c
  join pets.profiles a using (user_id)
  where c.post_id = p_post and pets_private.can_see_comment(c.id)
  order by c.created_at;
$$;

create function pets.add_comment(p_id uuid, p_post uuid, p_body text) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not pets_private.can_see_post(p_post) then raise exception 'no such post' using errcode = 'P0002'; end if;
  perform pg_advisory_xact_lock(hashtextextended('add_comment:' || auth.uid(), 0));
  if exists (select 1 from pets.comments c where c.id = p_id and c.user_id = auth.uid()) then return; end if;
  if (select count(*) from pets.comments c where c.post_id = p_post and c.user_id = auth.uid()) >= 100 then
    raise exception 'too many comments' using errcode = 'P0001';
  end if;
  insert into pets.comments (id, post_id, user_id, body) values (p_id, p_post, auth.uid(), btrim(p_body));
end;
$$;

-- Whoever wrote it, or whose post it is on.
create function pets.delete_comment(p_id uuid) returns void
language sql security definer
set search_path = ''
as $$
  delete from pets.comments c using pets.posts p
  where c.id = p_id and p.id = c.post_id and auth.uid() in (c.user_id, p.user_id);
$$;

-- Reports a post, or a comment on it. The caller no longer sees it. Harmless to repeat.
create function pets.report(p_post uuid, p_comment uuid, p_reason text) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_comment is null then
    insert into pets.reports (reporter, author, post_id, reason, body, photo_path)
    select auth.uid(), p.user_id, p.id, p_reason, p.body, p.photo_path from pets.posts p
    where p.id = p_post and p.user_id <> auth.uid() and pets_private.can_see_post(p.id)
    on conflict do nothing;
  else
    insert into pets.reports (reporter, author, post_id, comment_id, reason, body)
    select auth.uid(), c.user_id, c.post_id, c.id, p_reason, c.body from pets.comments c
    where c.id = p_comment and c.post_id = p_post and c.user_id <> auth.uid() and pets_private.can_see_comment(c.id)
    on conflict do nothing;
  end if;
end;
$$;

-- As before. Also takes away what the two left on each other's posts.
create or replace function pets.block_person(p_user uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'signed out' using errcode = '28000'; end if;
  insert into pets.blocks (blocker, blocked) values (me, p_user) on conflict do nothing;
  perform pets.remove_friend(p_user);
  delete from pets.hearts h using pets.posts p
    where p.id = h.post_id and ((h.user_id = p_user and p.user_id = me) or (h.user_id = me and p.user_id = p_user));
  delete from pets.comments c using pets.posts p
    where p.id = c.post_id and ((c.user_id = p_user and p.user_id = me) or (c.user_id = me and p.user_id = p_user));
end;
$$;

revoke execute on function pets.share_post(uuid, text, boolean, uuid), pets.delete_post(uuid), pets.feed(timestamptz),
  pets.set_heart(uuid, boolean), pets.post_comments(uuid), pets.add_comment(uuid, uuid, text), pets.delete_comment(uuid),
  pets.report(uuid, uuid, text) from public, anon;
grant execute on function pets.share_post(uuid, text, boolean, uuid), pets.delete_post(uuid), pets.feed(timestamptz),
  pets.set_heart(uuid, boolean), pets.post_comments(uuid), pets.add_comment(uuid, uuid, text), pets.delete_comment(uuid),
  pets.report(uuid, uuid, text) to authenticated;
