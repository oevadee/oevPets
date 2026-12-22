-- Finished walks. One that is still going on is on the phone of whoever started it.
create table public.walks (
  -- Made on the phone, so that sending a walk twice is harmless.
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  distance_m integer check (distance_m between 1 and 200000),
  note text not null default '' check (char_length(note) <= 500),
  walker_id uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (ended_at > started_at and ended_at <= started_at + interval '24 hours'),
  unique (household_id, id)
);
create index walks_latest on public.walks (household_id, started_at desc) where deleted_at is null;

create table public.walk_pets (
  household_id uuid not null,
  walk_id uuid not null,
  pet_id uuid not null,
  pee boolean not null default false,
  poop boolean not null default false,
  primary key (walk_id, pet_id),
  foreign key (household_id, walk_id) references public.walks (household_id, id) on delete cascade,
  foreign key (household_id, pet_id) references public.pets (household_id, id) on delete cascade
);
create index walk_pets_pet on public.walk_pets (household_id, pet_id);

create trigger touch before update on public.walks for each row execute function private.touch();

alter table public.walks enable row level security;
alter table public.walk_pets enable row level security;
revoke all on public.walks, public.walk_pets from anon, authenticated;

-- Reading only. A walk and its pets change together, in the functions below.
grant select on public.walks, public.walk_pets to authenticated;
create policy "Members read" on public.walks for select to authenticated
  using ((select private.is_member(household_id)));
create policy "Members read" on public.walk_pets for select to authenticated
  using ((select private.is_member(household_id)));

-- Adds a walk, or changes one with `p_new` false. `p_pets` is [{"pet_id": …, "pee": true, "poop": false}].
-- A phone without a connection sends walks later, so a refusal here has its own codes: the phone keeps
-- trying after anything else, such as an expired session.
create function public.save_walk(
  p_id uuid, p_household uuid, p_new boolean, p_started_at timestamptz, p_ended_at timestamptz,
  p_distance_m integer, p_note text, p_walker uuid, p_pets jsonb
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  before public.walks;
begin
  if not private.is_member(p_household) then raise exception 'not in this household' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_pets) is distinct from 'array' or jsonb_array_length(p_pets) = 0 then
    raise exception 'a walk needs a pet' using errcode = '22023';
  end if;

  select * into before from public.walks w where w.id = p_id for update;
  if found and before.household_id <> p_household then
    raise exception 'another household' using errcode = 'P0001';
  end if;
  if p_new and found then return; end if; -- It arrived before, and may have been changed since.
  if not p_new and (not found or before.deleted_at is not null) then
    raise exception 'this walk was deleted' using errcode = 'P0002';
  end if;

  -- Somebody who has left stays on their old walks.
  if p_walker is not null and p_walker is distinct from before.walker_id and not exists (
    select 1 from public.household_members m where m.household_id = p_household and m.user_id = p_walker
  ) then raise exception 'the walker is not in this household' using errcode = 'P0001'; end if;

  insert into public.walks as w (id, household_id, started_at, ended_at, distance_m, note, walker_id)
  values (p_id, p_household, p_started_at, p_ended_at, p_distance_m, btrim(coalesce(p_note, '')), p_walker)
  on conflict (id) do update set
    started_at = excluded.started_at, ended_at = excluded.ended_at, distance_m = excluded.distance_m,
    note = excluded.note, walker_id = excluded.walker_id;
  delete from public.walk_pets wp where wp.walk_id = p_id;
  insert into public.walk_pets (household_id, walk_id, pet_id, pee, poop)
  select p_household, p_id, pet.pet_id, coalesce(pet.pee, false), coalesce(pet.poop, false)
  from jsonb_to_recordset(p_pets) as pet (pet_id uuid, pee boolean, poop boolean);
end;
$$;

-- Hides a walk. Deleting it again is harmless.
create function public.delete_walk(p_id uuid) returns void
language sql security definer
set search_path = ''
as $$
  update public.walks w set deleted_at = now()
  where w.id = p_id and w.deleted_at is null and private.is_member(w.household_id);
$$;

revoke execute on function
  public.save_walk(uuid, uuid, boolean, timestamptz, timestamptz, integer, text, uuid, jsonb),
  public.delete_walk(uuid) from public, anon;
grant execute on function
  public.save_walk(uuid, uuid, boolean, timestamptz, timestamptz, integer, text, uuid, jsonb),
  public.delete_walk(uuid) to authenticated;
