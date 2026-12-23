-- oevPets on the login that every app uses.

create trigger join_pets after insert on pets.profiles for each row execute function shared.join_on_insert('pets');
create trigger claim_username after insert or update of username on pets.profiles
  for each row execute function shared.claim_username();

create or replace function shared.spread_username() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.accounts a set username = new.username, updated_at = now()
    where a.user_id = new.user_id and a.username <> new.username;
  update pets.profiles p set username = new.username, updated_at = now()
    where p.user_id = new.user_id and p.username <> new.username;
  return null;
end;
$$;

-- For somebody who has a username from another app: makes their profile with it, so that they are not asked again.
-- False when they have none, and then the app asks. Harmless to repeat.
create function pets.start_profile() returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'signed out' using errcode = '28000'; end if;
  insert into pets.profiles (user_id, username, display_name)
    select u.user_id, u.username, coalesce(nullif(btrim(left(btrim(a.display_name), 40)), ''), u.username)
    from shared.usernames u left join public.accounts a using (user_id)
    where u.user_id = me
    on conflict (user_id) do nothing;
  return exists (select 1 from pets.profiles p where p.user_id = me);
end;
$$;

-- Such as {oevFits}. Empty when the login is only for oevPets.
create function pets.my_other_apps() returns text[]
language sql stable security definer
set search_path = ''
as $$
  select shared.other_apps(auth.uid(), 'pets');
$$;

-- The households that go when this person leaves. For the function delete-account, which deletes their photos first.
create function pets.households_of_only(p_user uuid) returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select mine.household_id from pets.household_members mine
  where mine.user_id = p_user
    and not exists (select 1 from pets.household_members o where o.household_id = mine.household_id and o.user_id <> p_user);
$$;

-- Deletes what oevPets has about somebody. A household of only them goes with everything in it. A household with others
-- stays, with what they logged but without their name, and gets a new owner if it would have none. The photos go
-- before, through the storage API. The same rules, in words, are in oevPets, packages/core. True when the login is gone.
create function pets.leave_pets(p_user uuid) returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  -- Locked, so that nobody joins or leaves at the same moment.
  perform 1 from pets.households h
    where h.id in (select m.household_id from pets.household_members m where m.user_id = p_user)
    order by h.id for update;

  delete from pets.households h where h.id in (select pets.households_of_only(p_user));

  -- Whoever has been there longest.
  update pets.household_members heir set role = 'owner'
  from (
    select distinct on (m.household_id) m.household_id, m.user_id
    from pets.household_members m
    where m.user_id <> p_user
      and exists (select 1 from pets.household_members mine where mine.household_id = m.household_id and mine.user_id = p_user)
      and not exists (
        select 1 from pets.household_members o
        where o.household_id = m.household_id and o.role = 'owner' and o.user_id <> p_user
      )
    order by m.household_id, m.joined_at, m.user_id
  ) next
  where heir.household_id = next.household_id and heir.user_id = next.user_id;

  delete from pets.profiles p where p.user_id = p_user;
  return shared.leave_app(p_user, 'pets');
end;
$$;

-- Replaces the one that always deleted the login. The login now stays while another app uses it.
create or replace function pets.delete_account() returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'signed out' using errcode = '28000'; end if;
  perform pets.leave_pets(auth.uid());
end;
$$;

revoke execute on function pets.start_profile(), pets.my_other_apps(), pets.households_of_only(uuid), pets.leave_pets(uuid)
  from public, anon, authenticated;
grant execute on function pets.start_profile(), pets.my_other_apps() to authenticated;
grant execute on function pets.households_of_only(uuid), pets.leave_pets(uuid) to service_role;
