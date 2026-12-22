-- Toys, gear and bedding, which pets use them, when they were washed and whether they still fit.
create table public.items (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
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

create table public.item_pets (
  household_id uuid not null,
  item_id uuid not null,
  pet_id uuid not null,
  primary key (item_id, pet_id),
  foreign key (household_id, item_id) references public.items (household_id, id) on delete cascade,
  foreign key (household_id, pet_id) references public.pets (household_id, id) on delete cascade
);
create index item_pets_item on public.item_pets (household_id, item_id);
create index item_pets_pet on public.item_pets (household_id, pet_id);

-- One load of laundry, with everything that was in it.
create table public.washes (
  -- Made on the phone, so that sending one twice is harmless.
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  washed_on date not null,
  washed_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (household_id, id)
);
create index washes_latest on public.washes (household_id, washed_on desc) where deleted_at is null;

create table public.wash_items (
  household_id uuid not null,
  wash_id uuid not null,
  item_id uuid not null,
  primary key (wash_id, item_id),
  foreign key (household_id, wash_id) references public.washes (household_id, id) on delete cascade,
  foreign key (household_id, item_id) references public.items (household_id, id) on delete cascade
);
create index wash_items_wash on public.wash_items (household_id, wash_id);
create index wash_items_item on public.wash_items (household_id, item_id);

create table public.fit_checks (
  id uuid primary key,
  household_id uuid not null,
  item_id uuid not null,
  pet_id uuid not null,
  checked_on date not null,
  result text not null check (result in ('good', 'tight', 'loose')),
  created_by uuid default auth.uid() references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (household_id, item_id) references public.items (household_id, id) on delete cascade,
  foreign key (household_id, pet_id) references public.pets (household_id, id) on delete cascade
);
create index fit_checks_item on public.fit_checks (household_id, item_id, checked_on desc);
create index fit_checks_pet on public.fit_checks (household_id, pet_id);

create trigger touch before update on public.items for each row execute function private.touch();

alter table public.items enable row level security;
alter table public.item_pets enable row level security;
alter table public.washes enable row level security;
alter table public.wash_items enable row level security;
alter table public.fit_checks enable row level security;
revoke all on public.items, public.item_pets, public.washes, public.wash_items, public.fit_checks from anon, authenticated;

grant select on public.items, public.item_pets, public.washes, public.wash_items, public.fit_checks to authenticated;
-- The rest of an item changes together with its pets, in save_item.
grant update (photo_path, retired_at) on public.items to authenticated;
grant insert (id, household_id, item_id, pet_id, checked_on, result) on public.fit_checks to authenticated;
grant update (deleted_at) on public.fit_checks to authenticated;

create policy "Members read" on public.items for select to authenticated using ((select private.is_member(household_id)));
create policy "Members change" on public.items for update to authenticated
  using ((select private.is_member(household_id))) with check ((select private.is_member(household_id)));
create policy "Members read" on public.item_pets for select to authenticated using ((select private.is_member(household_id)));
create policy "Members read" on public.washes for select to authenticated using ((select private.is_member(household_id)));
create policy "Members read" on public.wash_items for select to authenticated using ((select private.is_member(household_id)));
create policy "Members read" on public.fit_checks for select to authenticated using ((select private.is_member(household_id)));
create policy "Members add" on public.fit_checks for insert to authenticated with check ((select private.is_member(household_id)));
create policy "Members change" on public.fit_checks for update to authenticated
  using ((select private.is_member(household_id))) with check ((select private.is_member(household_id)));

-- Adds an item with the pets that use it, or changes both with `p_new` false. Harmless to repeat.
create function public.save_item(
  p_id uuid, p_household uuid, p_new boolean, p_kind text, p_gear_type text, p_name text, p_material text,
  p_size text, p_washable boolean, p_wash_days integer, p_fit_days integer, p_pets uuid[]
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  before public.items;
begin
  if not private.is_member(p_household) then raise exception 'not in this household' using errcode = 'P0001'; end if;
  if coalesce(cardinality(p_pets), 0) = 0 then raise exception 'an item needs a pet' using errcode = '22023'; end if;
  select * into before from public.items i where i.id = p_id for update;
  if found and before.household_id <> p_household then
    raise exception 'another household' using errcode = 'P0001';
  end if;
  if p_new and found then return; end if; -- It arrived before, and may have been changed since.
  if not p_new and not found then raise exception 'no such item' using errcode = 'P0002'; end if;

  insert into public.items as i
    (id, household_id, kind, gear_type, name, material, size, washable, wash_days, fit_days)
  values (p_id, p_household, p_kind, p_gear_type, btrim(p_name), btrim(coalesce(p_material, '')),
    btrim(coalesce(p_size, '')), p_washable, p_wash_days, p_fit_days)
  on conflict (id) do update set
    kind = excluded.kind, gear_type = excluded.gear_type, name = excluded.name, material = excluded.material,
    size = excluded.size, washable = excluded.washable, wash_days = excluded.wash_days, fit_days = excluded.fit_days;
  delete from public.item_pets ip where ip.item_id = p_id;
  insert into public.item_pets (household_id, item_id, pet_id)
  select distinct p_household, p_id, pet from unnest(p_pets) pet;
end;
$$;

-- Logs a load of laundry. Harmless to repeat, with its own codes for a refusal, like save_walk.
create function public.save_wash(p_id uuid, p_household uuid, p_washed_on date, p_washed_by uuid, p_items uuid[])
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  before public.washes;
begin
  if not private.is_member(p_household) then raise exception 'not in this household' using errcode = 'P0001'; end if;
  if coalesce(cardinality(p_items), 0) = 0 then raise exception 'a wash needs an item' using errcode = '22023'; end if;
  -- One day more, as it is tomorrow somewhere already.
  if p_washed_on > (now() at time zone 'utc')::date + 1 then
    raise exception 'a wash cannot be in the future' using errcode = '22023';
  end if;
  select * into before from public.washes w where w.id = p_id for update;
  if found and before.household_id <> p_household then
    raise exception 'another household' using errcode = 'P0001';
  end if;
  if found then return; end if; -- It arrived before.
  if p_washed_by is not null and not exists (
    select 1 from public.household_members m where m.household_id = p_household and m.user_id = p_washed_by
  ) then raise exception 'that person is not in this household' using errcode = 'P0001'; end if;

  insert into public.washes (id, household_id, washed_on, washed_by) values (p_id, p_household, p_washed_on, p_washed_by);
  insert into public.wash_items (household_id, wash_id, item_id)
  select distinct p_household, p_id, item from unnest(p_items) item;
end;
$$;

create function public.delete_wash(p_id uuid) returns void
language sql security definer
set search_path = ''
as $$
  update public.washes w set deleted_at = now()
  where w.id = p_id and w.deleted_at is null and private.is_member(w.household_id);
$$;

revoke execute on function
  public.save_item(uuid, uuid, boolean, text, text, text, text, text, boolean, integer, integer, uuid[]),
  public.save_wash(uuid, uuid, date, uuid, uuid[]),
  public.delete_wash(uuid) from public, anon;
grant execute on function
  public.save_item(uuid, uuid, boolean, text, text, text, text, text, boolean, integer, integer, uuid[]),
  public.save_wash(uuid, uuid, date, uuid, uuid[]),
  public.delete_wash(uuid) to authenticated;
