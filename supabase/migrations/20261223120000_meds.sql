-- What a pet is given. Doses are the words of the label or the vet: nothing here reads them.
create table public.medicines (
  id uuid primary key,
  household_id uuid not null,
  pet_id uuid not null,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 60),
  note text check (note = btrim(note) and char_length(note) between 1 and 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- No longer given, with its history kept.
  archived_at timestamptz,
  foreign key (household_id, pet_id) references public.pets (household_id, id) on delete cascade,
  unique (household_id, id)
);
create index medicines_pet on public.medicines (household_id, pet_id);

-- When a medicine is given. A changed schedule is a new row and the old one ends, so that what was planned
-- in the past stays true.
create table public.med_schedules (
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
  foreign key (household_id, medicine_id) references public.medicines (household_id, id) on delete cascade,
  unique (household_id, medicine_id, id)
);
create index med_schedules_medicine on public.med_schedules (household_id, medicine_id);

-- What was given or skipped. Due, late and missed are worked out by the apps and never stored.
create table public.doses (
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
  given_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check ((schedule_id is null) = (slot_day is null) and (schedule_id is null) = (slot_time is null)),
  foreign key (household_id, medicine_id) references public.medicines (household_id, id) on delete cascade,
  foreign key (household_id, medicine_id, schedule_id) references public.med_schedules (household_id, medicine_id, id)
);
create index doses_latest on public.doses (household_id, at desc) where deleted_at is null;
-- Not unique: two phones without a connection can both have given it, and hiding that would be dangerous.
create index doses_slot on public.doses (schedule_id, slot_day, slot_time) where deleted_at is null;

create trigger touch before update on public.medicines for each row execute function private.touch();
create trigger touch before update on public.doses for each row execute function private.touch();

alter table public.medicines enable row level security;
alter table public.med_schedules enable row level security;
alter table public.doses enable row level security;
revoke all on public.medicines, public.med_schedules, public.doses from anon, authenticated;

grant select on public.medicines, public.med_schedules, public.doses to authenticated;
grant insert (id, household_id, pet_id, name, note) on public.medicines to authenticated;
grant update (name, note, archived_at) on public.medicines to authenticated;
grant insert (id, household_id, medicine_id, dose, repeat, every, times, starts_on, ends_on) on public.med_schedules to authenticated;
grant update (ends_on) on public.med_schedules to authenticated;

create policy "Members read" on public.medicines for select to authenticated using ((select private.is_member(household_id)));
create policy "Members add" on public.medicines for insert to authenticated with check ((select private.is_member(household_id)));
create policy "Members change" on public.medicines for update to authenticated
  using ((select private.is_member(household_id))) with check ((select private.is_member(household_id)));
create policy "Members read" on public.med_schedules for select to authenticated using ((select private.is_member(household_id)));
create policy "Members add" on public.med_schedules for insert to authenticated with check ((select private.is_member(household_id)));
create policy "Members change" on public.med_schedules for update to authenticated
  using ((select private.is_member(household_id))) with check ((select private.is_member(household_id)));
-- Doses change in the functions below.
create policy "Members read" on public.doses for select to authenticated using ((select private.is_member(household_id)));

-- Ends a schedule the day before the new one begins, both or neither. Harmless to repeat.
create function public.change_schedule(
  p_old uuid, p_id uuid, p_dose text, p_repeat text, p_every integer, p_times time[], p_starts_on date, p_ends_on date
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  old public.med_schedules;
begin
  select * into old from public.med_schedules s where s.id = p_old for update;
  if not found or not private.is_member(old.household_id) then
    raise exception 'no such schedule' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.med_schedules s where s.id = p_id and s.medicine_id = old.medicine_id) then return; end if;
  -- That day would plan the same dose again.
  if exists (
    select 1 from public.doses d where d.schedule_id = p_old and d.slot_day >= p_starts_on and d.deleted_at is null
  ) then raise exception 'a dose is logged on that day' using errcode = 'P0001'; end if;

  update public.med_schedules s
  set ends_on = greatest(s.starts_on - 1, least(s.ends_on, p_starts_on - 1)) where s.id = p_old;
  insert into public.med_schedules (id, household_id, medicine_id, dose, repeat, every, times, starts_on, ends_on)
  values (p_id, old.household_id, old.medicine_id, p_dose, p_repeat, p_every, p_times, p_starts_on, p_ends_on);
end;
$$;

-- Logs a dose, or changes it with `p_new` false. When somebody already logged the same planned dose, it logs
-- nothing and returns that one. With `p_offline` the dose was given without a connection: it did happen, so
-- it is kept beside the other. Harmless to repeat, with its own codes for a refusal, like save_walk.
create function public.save_dose(
  p_id uuid, p_household uuid, p_new boolean, p_offline boolean, p_medicine uuid, p_schedule uuid, p_day date,
  p_time time, p_dose text, p_status text, p_at timestamptz, p_by uuid
) returns setof public.doses
language plpgsql security definer
set search_path = ''
as $$
declare
  before public.doses;
begin
  if not private.is_member(p_household) then raise exception 'not in this household' using errcode = 'P0001'; end if;
  -- One at a time for each medicine, so that two phones cannot both be first.
  perform 1 from public.medicines m where m.id = p_medicine and m.household_id = p_household for update;
  select * into before from public.doses d where d.id = p_id for update;
  if found and before.household_id <> p_household then
    raise exception 'another household' using errcode = 'P0001';
  end if;
  if p_new and before.id is not null then return; end if; -- It arrived before, and may have been changed since.
  if not p_new and (before.id is null or before.deleted_at is not null) then
    raise exception 'this was deleted' using errcode = 'P0002';
  end if;
  if p_by is not null and p_by is distinct from before.given_by and not exists (
    select 1 from public.household_members m where m.household_id = p_household and m.user_id = p_by
  ) then raise exception 'that person is not in this household' using errcode = 'P0001'; end if;

  if not p_new then
    -- The planned dose that it was stays.
    update public.doses d set status = p_status, at = p_at, given_by = p_by where d.id = p_id;
    return;
  end if;
  if not p_offline and p_schedule is not null then
    return query select * from public.doses d
      where d.household_id = p_household and d.medicine_id = p_medicine
        and d.schedule_id = p_schedule and d.slot_day = p_day and d.slot_time = p_time and d.deleted_at is null
      order by d.at limit 1;
    if found then return; end if;
  end if;
  insert into public.doses (id, household_id, medicine_id, schedule_id, slot_day, slot_time, dose, status, at, given_by)
  values (p_id, p_household, p_medicine, p_schedule, p_day, p_time, p_dose, p_status, p_at, p_by);
end;
$$;

create function public.delete_dose(p_id uuid) returns void
language sql security definer
set search_path = ''
as $$
  update public.doses d set deleted_at = now()
  where d.id = p_id and d.deleted_at is null and private.is_member(d.household_id);
$$;

revoke execute on function
  public.change_schedule(uuid, uuid, text, text, integer, time[], date, date),
  public.save_dose(uuid, uuid, boolean, boolean, uuid, uuid, date, time, text, text, timestamptz, uuid),
  public.delete_dose(uuid) from public, anon;
grant execute on function
  public.change_schedule(uuid, uuid, text, text, integer, time[], date, date),
  public.save_dose(uuid, uuid, boolean, boolean, uuid, uuid, date, time, text, text, timestamptz, uuid),
  public.delete_dose(uuid) to authenticated;
