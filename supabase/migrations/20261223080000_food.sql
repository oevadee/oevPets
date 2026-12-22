-- What the pets of a household eat. Shared, so that one pack can feed several of them.
create table public.foods (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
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
create table public.food_stock (
  id uuid primary key,
  household_id uuid not null,
  food_id uuid not null,
  kind text not null check (kind in ('pack', 'count')),
  grams integer not null check (grams between 0 and 100000 and (kind = 'count' or grams > 0)),
  created_by uuid default auth.uid() references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (household_id, food_id) references public.foods (household_id, id) on delete cascade
);
create index food_stock_latest on public.food_stock (household_id, food_id, created_at desc);

-- A meal that a pet gets every day. `at` is the time at home.
create table public.feeding_plans (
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
  foreign key (household_id, pet_id) references public.pets (household_id, id) on delete cascade,
  foreign key (household_id, food_id) references public.foods (household_id, id) on delete cascade,
  unique (household_id, id)
);
create index feeding_plans_pet on public.feeding_plans (household_id, pet_id) where archived_at is null;

create table public.feedings (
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
  fed_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check ((plan_id is null) = (plan_day is null)),
  foreign key (household_id, pet_id) references public.pets (household_id, id) on delete cascade,
  foreign key (household_id, food_id) references public.foods (household_id, id) on delete cascade,
  foreign key (household_id, plan_id) references public.feeding_plans (household_id, id)
);
create index feedings_latest on public.feedings (household_id, fed_at desc) where deleted_at is null;
create index feedings_food on public.feedings (food_id, fed_at) where deleted_at is null;

create trigger touch before update on public.foods for each row execute function private.touch();
create trigger touch before update on public.feeding_plans for each row execute function private.touch();
create trigger touch before update on public.feedings for each row execute function private.touch();

alter table public.foods enable row level security;
alter table public.food_stock enable row level security;
alter table public.feeding_plans enable row level security;
alter table public.feedings enable row level security;
revoke all on public.foods, public.food_stock, public.feeding_plans, public.feedings from anon, authenticated;

grant select on public.foods, public.food_stock, public.feeding_plans, public.feedings to authenticated;
grant insert (id, household_id, name, is_treat) on public.foods to authenticated;
grant update (name, is_treat, archived_at) on public.foods to authenticated;
grant insert (id, household_id, food_id, kind, grams) on public.food_stock to authenticated;
grant insert (id, household_id, pet_id, food_id, at, grams) on public.feeding_plans to authenticated;
grant update (food_id, at, grams, archived_at) on public.feeding_plans to authenticated;

create policy "Members read" on public.foods for select to authenticated using ((select private.is_member(household_id)));
create policy "Members add" on public.foods for insert to authenticated with check ((select private.is_member(household_id)));
create policy "Members change" on public.foods for update to authenticated
  using ((select private.is_member(household_id))) with check ((select private.is_member(household_id)));
create policy "Members read" on public.food_stock for select to authenticated using ((select private.is_member(household_id)));
create policy "Members add" on public.food_stock for insert to authenticated with check ((select private.is_member(household_id)));
create policy "Members read" on public.feeding_plans for select to authenticated using ((select private.is_member(household_id)));
create policy "Members add" on public.feeding_plans for insert to authenticated with check ((select private.is_member(household_id)));
create policy "Members change" on public.feeding_plans for update to authenticated
  using ((select private.is_member(household_id))) with check ((select private.is_member(household_id)));
-- What was fed changes in the functions below.
create policy "Members read" on public.feedings for select to authenticated using ((select private.is_member(household_id)));

-- The foods with what is left of each in grams. Null when nobody has entered a pack or a count.
-- Below zero means that more was fed than was entered.
create view public.food_list with (security_invoker = true) as
select f.id, f.household_id, f.name, f.is_treat,
  case when start.at is not null then
    (select sum(s.grams) from public.food_stock s where s.food_id = f.id and s.created_at >= start.at)
    - coalesce((select sum(d.grams) from public.feedings d
        where d.food_id = f.id and d.deleted_at is null and d.fed_at >= start.at), 0)
  end::integer as left_grams
from public.foods f
cross join lateral (
  -- The last count, or else the first pack.
  select coalesce(max(s.created_at) filter (where s.kind = 'count'), min(s.created_at)) as at
  from public.food_stock s where s.food_id = f.id
) start
where f.archived_at is null;
revoke all on public.food_list from anon, authenticated;
grant select on public.food_list to authenticated;

-- Adds what a pet ate, or changes it with `p_new` false. Harmless to repeat, with its own codes for a
-- refusal, like save_walk.
create function public.save_feeding(
  p_id uuid, p_household uuid, p_new boolean, p_pet uuid, p_food uuid, p_grams integer, p_fed_at timestamptz,
  p_fed_by uuid, p_plan uuid, p_plan_day date
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  before public.feedings;
begin
  if not private.is_member(p_household) then raise exception 'not in this household' using errcode = 'P0001'; end if;
  select * into before from public.feedings f where f.id = p_id for update;
  if found and before.household_id <> p_household then
    raise exception 'another household' using errcode = 'P0001';
  end if;
  if p_new and found then return; end if; -- It arrived before, and may have been changed since.
  if not p_new and (not found or before.deleted_at is not null) then
    raise exception 'this was deleted' using errcode = 'P0002';
  end if;
  if p_fed_by is not null and p_fed_by is distinct from before.fed_by and not exists (
    select 1 from public.household_members m where m.household_id = p_household and m.user_id = p_fed_by
  ) then raise exception 'the feeder is not in this household' using errcode = 'P0001'; end if;

  insert into public.feedings as f (id, household_id, pet_id, food_id, grams, fed_at, fed_by, plan_id, plan_day)
  values (p_id, p_household, p_pet, p_food, p_grams, p_fed_at, p_fed_by, p_plan, p_plan_day)
  on conflict (id) do update set
    pet_id = excluded.pet_id, food_id = excluded.food_id, grams = excluded.grams, fed_at = excluded.fed_at,
    fed_by = excluded.fed_by, plan_id = excluded.plan_id, plan_day = excluded.plan_day;
end;
$$;

create function public.delete_feeding(p_id uuid) returns void
language sql security definer
set search_path = ''
as $$
  update public.feedings f set deleted_at = now()
  where f.id = p_id and f.deleted_at is null and private.is_member(f.household_id);
$$;

revoke execute on function
  public.save_feeding(uuid, uuid, boolean, uuid, uuid, integer, timestamptz, uuid, uuid, date),
  public.delete_feeding(uuid) from public, anon;
grant execute on function
  public.save_feeding(uuid, uuid, boolean, uuid, uuid, integer, timestamptz, uuid, uuid, date),
  public.delete_feeding(uuid) to authenticated;
