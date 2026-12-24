-- The food and training of oevBody, so that the iPhone and the web app show the same. As with the wardrobe of oevFits:
-- the apps make the ids and the times (their own, in ms), the newest version of a row wins, deleted rows stay and are
-- marked by deleted_at, and rev grows with every accepted change, so that an app can ask for "everything after rev N".
create sequence body.sync_rev;

-- What somebody eats. Values are per 100 g, or per 100 ml when basis is 'ml'.
create table body.foods (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  name text not null check (char_length(name) between 1 and 200),
  brand text check (char_length(brand) <= 200),
  basis text not null check (basis in ('g', 'ml')),
  kcal double precision not null check (kcal >= 0),
  protein_g double precision not null check (protein_g >= 0),
  carbs_g double precision not null check (carbs_g >= 0),
  fat_g double precision not null check (fat_g >= 0),
  rev bigint not null default 0,
  primary key (user_id, id)
);

create table body.recipes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  name text not null check (char_length(name) between 1 and 200),
  -- The finished dish.
  total_grams double precision not null check (total_grams > 0),
  servings double precision not null check (servings > 0),
  -- [{ "foodKey": "off:590...", "grams": 50 }]. A food of the person's own is "user:<id in body.foods>".
  items jsonb not null check (jsonb_typeof(items) = 'array' and pg_column_size(items) < 65536),
  rev bigint not null default 0,
  primary key (user_id, id)
);

-- One food in one meal. It has its own numbers, so that a day stays as it was when a food changes.
create table body.meals (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  date date not null,
  meal text not null check (meal in ('breakfast', 'lunch', 'dinner', 'snack')),
  -- Null for a food from a photo. A recipe is "recipe:<id in body.recipes>".
  food_key text check (char_length(food_key) <= 200),
  name text not null check (char_length(name) between 1 and 200),
  grams double precision not null check (grams > 0),
  unit text not null check (unit in ('g', 'ml')),
  kcal double precision not null check (kcal >= 0),
  protein_g double precision not null check (protein_g >= 0),
  carbs_g double precision not null check (carbs_g >= 0),
  fat_g double precision not null check (fat_g >= 0),
  rev bigint not null default 0,
  primary key (user_id, id)
);

-- The id is the day from which it counts, such as '2026-12-24', so that two devices never make two for one day.
create table body.targets (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (id ~ '^\d{4}-\d{2}-\d{2}$'),
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  kcal double precision not null check (kcal > 0),
  protein_g double precision not null check (protein_g >= 0),
  carbs_g double precision not null check (carbs_g >= 0),
  fat_g double precision not null check (fat_g >= 0),
  rev bigint not null default 0,
  primary key (user_id, id)
);

-- The weekly plan. The id is the weekday, '1' for Monday. A day without a row is a rest day.
create table body.plan_days (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (id ~ '^[1-7]$'),
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  title text not null check (char_length(title) between 1 and 200),
  -- [{ "name": "Back squat", "sets": 4, "reps": 6, "weightKg": 90 }], in order. Without a weight it is null.
  exercises jsonb not null check (jsonb_typeof(exercises) = 'array' and pg_column_size(exercises) < 65536),
  rev bigint not null default 0,
  primary key (user_id, id)
);

create table body.workouts (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  date date not null,
  title text not null check (char_length(title) between 1 and 200),
  -- The day of the plan that it follows, if any.
  weekday smallint check (weekday between 1 and 7),
  finished_at bigint,
  rev bigint not null default 0,
  primary key (user_id, id)
);

-- Not inside the workout, so that a set logged on the phone and one logged on the web both stay.
create table body.sets (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  workout_id text not null check (char_length(workout_id) between 1 and 64),
  exercise text not null check (char_length(exercise) between 1 and 200),
  reps integer check (reps >= 0),
  weight_kg double precision check (weight_kg >= 0),
  rev bigint not null default 0,
  primary key (user_id, id)
);

-- What the coach knows about the person: goal, age, height, weight and how they live. One row, with the id 'me'.
create table body.coach_profiles (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (id = 'me'),
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  profile jsonb not null check (jsonb_typeof(profile) = 'object' and pg_column_size(profile) < 65536),
  rev bigint not null default 0,
  primary key (user_id, id)
);

-- Keeps the newest version of a row whatever the order of arrival. Sending the same version again changes nothing, so an
-- app can repeat an upload that it is not sure about.
create function body.accept_newer() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
    and greatest(new.updated_at, coalesce(new.deleted_at, 0))
      <= greatest(old.updated_at, coalesce(old.deleted_at, 0))
  then
    return null;
  end if;
  -- One upload of a person at a time. Otherwise a later rev could be seen before an earlier one, and an app that asks
  -- for "everything after" would miss a row for good.
  perform pg_advisory_xact_lock(hashtextextended('body.sync:' || new.user_id::text, 0));
  new.rev := nextval('body.sync_rev');
  return new;
end;
$$;
revoke execute on function body.accept_newer() from public, anon, authenticated;
grant usage on sequence body.sync_rev to authenticated;

-- The same for every table: only the owner, only signed in, and no real deletes.
do $$
declare
  name text;
begin
  foreach name in array array['foods', 'recipes', 'meals', 'targets', 'plan_days', 'workouts', 'sets', 'coach_profiles'] loop
    execute format('create trigger accept_newer before insert or update on body.%I
      for each row execute function body.accept_newer()', name);
    execute format('create trigger join_body after insert on body.%I
      for each row execute function shared.join_on_insert(''body'')', name);
    execute format('create index on body.%I (user_id, rev)', name);
    execute format('alter table body.%I enable row level security', name);
    execute format('revoke all on body.%I from anon, authenticated', name);
    execute format('grant select, insert, update on body.%I to authenticated', name);
    execute format('create policy "Owner reads" on body.%I for select to authenticated
      using ((select auth.uid()) = user_id)', name);
    execute format('create policy "Owner adds" on body.%I for insert to authenticated
      with check ((select auth.uid()) = user_id)', name);
    execute format('create policy "Owner changes" on body.%I for update to authenticated
      using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', name);
  end loop;
end;
$$;

-- Leaving takes the food and training along.
create or replace function body.leave_body(p_user uuid) returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  delete from body.foods t where t.user_id = p_user;
  delete from body.recipes t where t.user_id = p_user;
  delete from body.meals t where t.user_id = p_user;
  delete from body.targets t where t.user_id = p_user;
  delete from body.plan_days t where t.user_id = p_user;
  delete from body.workouts t where t.user_id = p_user;
  delete from body.sets t where t.user_id = p_user;
  delete from body.coach_profiles t where t.user_id = p_user;
  delete from body.turns t where t.user_id = p_user;
  return shared.leave_app(p_user, 'body');
end;
$$;
