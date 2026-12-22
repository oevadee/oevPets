create table public.pets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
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

create table public.pet_measurements (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  pet_id uuid not null,
  -- Weight in grams. Neck, chest and back in millimetres.
  kind text not null check (kind ~ '^[a-z-]{2,20}$'),
  value integer not null check (value > 0),
  measured_on date not null,
  created_by uuid default auth.uid() references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (household_id, pet_id) references public.pets (household_id, id) on delete cascade
);
create index pet_measurements_latest on public.pet_measurements (household_id, pet_id, kind, measured_on desc);

create function private.touch() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger touch before update on public.pets for each row execute function private.touch();

alter table public.pets enable row level security;
alter table public.pet_measurements enable row level security;
revoke all on public.pets, public.pet_measurements from anon, authenticated;

-- The columns say what may change. A pet or a measurement never moves to another household.
grant select on public.pets, public.pet_measurements to authenticated;
grant insert (id, household_id, species, name, breed, birth_date, birth_date_estimated, allergies, modules, photo_path)
  on public.pets to authenticated;
grant update (species, name, breed, birth_date, birth_date_estimated, allergies, modules, photo_path, archived_at)
  on public.pets to authenticated;
grant insert (id, household_id, pet_id, kind, value, measured_on) on public.pet_measurements to authenticated;
grant update (value, measured_on, deleted_at) on public.pet_measurements to authenticated;

create policy "Members read" on public.pets for select to authenticated
  using ((select private.is_member(household_id)));
create policy "Members add" on public.pets for insert to authenticated
  with check ((select private.is_member(household_id)));
create policy "Members change" on public.pets for update to authenticated
  using ((select private.is_member(household_id))) with check ((select private.is_member(household_id)));
create policy "Members read" on public.pet_measurements for select to authenticated
  using ((select private.is_member(household_id)));
create policy "Members add" on public.pet_measurements for insert to authenticated
  with check ((select private.is_member(household_id)));
create policy "Members change" on public.pet_measurements for update to authenticated
  using ((select private.is_member(household_id))) with check ((select private.is_member(household_id)));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pet-photos', 'pet-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

-- The first folder of the path is the household. A path that is no uuid belongs to nobody.
create function private.is_member_of_path(p_path text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id::text = split_part(p_path, '/', 1) and m.user_id = (select auth.uid())
  );
$$;
revoke execute on function private.touch(), private.is_member_of_path(text) from public, anon;
grant execute on function private.is_member_of_path(text) to authenticated;

create policy "Members read pet photos" on storage.objects for select to authenticated
  using (bucket_id = 'pet-photos' and private.is_member_of_path(name));
create policy "Members add pet photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'pet-photos' and private.is_member_of_path(name));
create policy "Members delete pet photos" on storage.objects for delete to authenticated
  using (bucket_id = 'pet-photos' and private.is_member_of_path(name));
