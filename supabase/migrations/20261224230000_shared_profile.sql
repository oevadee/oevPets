-- One profile per person, the same in every app: the username, the name that others see, and the picture.
-- shared.usernames keeps the username, as it has to be unique. This has the other two, null while never chosen.
-- public.accounts, public.profiles.display_name and pets.profiles stay as copies, for the functions that show people
-- to each other and for the app versions that read and write them. Triggers keep them in step.
create table shared.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name = btrim(display_name) and char_length(display_name) between 1 and 40),
  -- <user id>/<random>.jpg in the bucket avatars, where only the owner writes.
  avatar_path text check (avatar_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]{8,64}\.jpg$'),
  updated_at timestamptz not null default now()
);
alter table shared.profiles enable row level security;
revoke all on shared.profiles from public, anon, authenticated;

-- What an app may have sent as a name, trimmed to fit. Null when nothing is left of it.
create function shared.clean_name(p_name text) returns text
language sql immutable
set search_path = ''
as $$
  select nullif(btrim(left(btrim(p_name), 40)), '');
$$;

-- What people have today. A name from oevFits goes first. oevPets fills in the username when it knows no name, which
-- is not a name that somebody chose.
insert into shared.profiles (user_id, display_name, avatar_path)
select * from (
  select u.id,
    coalesce(
      shared.clean_name(f.display_name), shared.clean_name(a.display_name),
      case when p.display_name <> p.username then p.display_name end
    ) as display_name,
    a.avatar_path
  from auth.users u
  left join public.profiles f on f.user_id = u.id and f.id = 'me'
  left join public.accounts a on a.user_id = u.id
  left join pets.profiles p on p.user_id = u.id
) known
where display_name is not null or avatar_path is not null;

alter table pets.profiles add column avatar_path text;

-- Copies a profile to every app that keeps one.
create function shared.spread_profile() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.accounts a
    set display_name = coalesce(new.display_name, a.display_name), avatar_path = new.avatar_path, updated_at = now()
    where a.user_id = new.user_id
      and (a.display_name, a.avatar_path) is distinct from (coalesce(new.display_name, a.display_name), new.avatar_path);
  -- A phone takes this row when it is newer than what it has. The times are in ms.
  update public.profiles f
    set display_name = new.display_name,
      updated_at = greatest(floor(extract(epoch from now()) * 1000)::bigint, greatest(f.updated_at, coalesce(f.deleted_at, 0)) + 1)
    where f.user_id = new.user_id and f.display_name <> new.display_name;
  update pets.profiles p
    set display_name = coalesce(new.display_name, p.display_name), avatar_path = new.avatar_path, updated_at = now()
    where p.user_id = new.user_id
      and (p.display_name, p.avatar_path) is distinct from (coalesce(new.display_name, p.display_name), new.avatar_path);
  return null;
end;
$$;

-- oevFits. Its phones and its web app write the name straight into public.profiles, together with settings that are
-- only of oevFits. So a row without a name, or the first row of somebody who chose a name in another app, gets the
-- shared one, and is a moment newer than what the phone sent, so that the phone takes it over.
-- The name sorts after accept_newer, which drops what is not newer.
create function public.fill_shared_name() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  chosen text := (select s.display_name from shared.profiles s where s.user_id = new.user_id);
begin
  if chosen is null or new.display_name = chosen then return new; end if;
  -- An upsert comes by as an insert first, also when the row is there.
  if shared.clean_name(new.display_name) is null
    or (tg_op = 'INSERT' and not exists (select 1 from public.profiles f where f.user_id = new.user_id and f.id = new.id))
  then
    new.display_name := chosen;
    new.updated_at := new.updated_at + 1;
  end if;
  return new;
end;
$$;
create trigger fill_shared_name before insert or update of display_name on public.profiles
  for each row execute function public.fill_shared_name();

-- Any other name is a new one, for every app. Takes the place of copy_display_name, which knew only public.accounts.
create function public.share_name() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into shared.profiles as s (user_id, display_name)
    select new.user_id, shared.clean_name(new.display_name) where shared.clean_name(new.display_name) is not null
    on conflict (user_id) do update set display_name = excluded.display_name, updated_at = now()
      where s.display_name is distinct from excluded.display_name;
  return null;
end;
$$;
drop trigger copy_display_name on public.profiles;
drop function public.copy_display_name();
create trigger share_name after insert or update of display_name on public.profiles
  for each row execute function public.share_name();

-- An account in oevFits starts with the name and the picture from the other apps.
create function public.fill_shared_profile() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  known shared.profiles;
begin
  select * into known from shared.profiles s where s.user_id = new.user_id;
  new.display_name := coalesce(known.display_name, new.display_name);
  new.avatar_path := coalesce(known.avatar_path, new.avatar_path);
  return new;
end;
$$;
create trigger fill_shared_profile before insert on public.accounts
  for each row execute function public.fill_shared_profile();

-- Now that the triggers are there, the copies take over what was chosen elsewhere.
create trigger spread_profile after insert or update on shared.profiles
  for each row execute function shared.spread_profile();
update shared.profiles set updated_at = now();

-- Such as {"username": "ana", "displayName": "Ana", "avatarPath": null}. Null is never chosen.
create function shared.profile_of(p_user uuid) returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object('username', u.username, 'displayName', s.display_name, 'avatarPath', s.avatar_path)
  from (select p_user as id) me
  left join shared.usernames u on u.user_id = me.id
  left join shared.profiles s on s.user_id = me.id;
$$;

-- 'ok', 'taken', 'bad-username' or 'bad-name'. Saves both or neither. Harmless to repeat.
create function shared.save_profile(p_user uuid, p_username text, p_display_name text) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  wanted text := lower(btrim(coalesce(p_username, '')));
  shown text := btrim(coalesce(p_display_name, ''));
begin
  if p_user is null then raise exception 'signed out' using errcode = '28000'; end if;
  if wanted !~ '^[a-z0-9_.]{3,20}$' then return 'bad-username'; end if;
  if char_length(shown) not between 1 and 40 then return 'bad-name'; end if;
  insert into shared.usernames as u (user_id, username) values (p_user, wanted)
    on conflict (user_id) do update set username = excluded.username where u.username <> excluded.username;
  insert into shared.profiles as s (user_id, display_name) values (p_user, shown)
    on conflict (user_id) do update set display_name = excluded.display_name, updated_at = now()
      where s.display_name is distinct from excluded.display_name;
  return 'ok';
exception when unique_violation then
  return 'taken';
end;
$$;

-- Sets the picture to a file that the person uploaded, or clears it with null. Returns the path that it replaced, so
-- that the app can delete that file. Needs no username.
create function shared.set_avatar(p_user uuid, p_path text) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  old text;
begin
  if p_user is null then raise exception 'signed out' using errcode = '28000'; end if;
  if p_path is not null and (
    split_part(p_path, '/', 1) <> p_user::text
    or p_path !~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]{8,64}\.jpg$'
    or not exists (select 1 from storage.objects o where o.bucket_id = 'avatars' and o.name = p_path)
  ) then
    raise exception 'not an avatar of the caller' using errcode = '22023';
  end if;
  insert into shared.profiles (user_id) values (p_user) on conflict do nothing;
  select s.avatar_path into old from shared.profiles s where s.user_id = p_user for update;
  update shared.profiles set avatar_path = p_path, updated_at = now() where user_id = p_user and avatar_path is distinct from p_path;
  return case when old is distinct from p_path then old end;
end;
$$;
revoke execute on all functions in schema shared from public, anon, authenticated;

-- The same functions in the schema of every app, as an app reaches `shared` only through its own.
do $$
declare
  app text;
begin
  foreach app in array array['public', 'pets', 'body'] loop
    execute format($f$
      create function %1$I.my_profile() returns jsonb
      language plpgsql stable security definer
      set search_path = ''
      as $b$
      begin
        if auth.uid() is null then raise exception 'signed out' using errcode = '28000'; end if;
        return shared.profile_of(auth.uid());
      end;
      $b$;
      create or replace function %1$I.set_avatar(p_path text) returns text
      language sql security definer
      set search_path = ''
      as $b$
        select shared.set_avatar(auth.uid(), p_path);
      $b$;
      revoke execute on function %1$I.my_profile(), %1$I.set_avatar(text) from public, anon;
      grant execute on function %1$I.my_profile(), %1$I.set_avatar(text) to authenticated;
    $f$, app);
  end loop;
end;
$$;

-- Saving also makes the row that an app needs to show the person to others.
create function public.save_profile(p_username text, p_display_name text) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  result text := shared.save_profile(auth.uid(), p_username, p_display_name);
begin
  if result = 'ok' then
    insert into public.accounts (user_id, username) select u.user_id, u.username from shared.usernames u where u.user_id = auth.uid()
      on conflict (user_id) do nothing;
  end if;
  return result;
end;
$$;

create or replace function pets.save_profile(p_username text, p_display_name text) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  result text := shared.save_profile(auth.uid(), p_username, p_display_name);
begin
  if result = 'ok' then perform pets.start_profile(); end if;
  return result;
end;
$$;

create function body.save_profile(p_username text, p_display_name text) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  result text := shared.save_profile(auth.uid(), p_username, p_display_name);
begin
  if result = 'ok' then perform shared.join_app(auth.uid(), 'body'); end if;
  return result;
end;
$$;
revoke execute on function public.fill_shared_name(), public.share_name(), public.fill_shared_profile(),
  public.save_profile(text, text), body.save_profile(text, text) from public, anon, authenticated;
grant execute on function public.save_profile(text, text), body.save_profile(text, text) to authenticated;

-- Was: the name from oevFits. Now what the person chose in any app, with the picture.
create or replace function pets.start_profile() returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'signed out' using errcode = '28000'; end if;
  insert into pets.profiles (user_id, username, display_name, avatar_path)
    select u.user_id, u.username, coalesce(s.display_name, u.username), s.avatar_path
    from shared.usernames u left join shared.profiles s using (user_id)
    where u.user_id = me
    on conflict (user_id) do nothing;
  return exists (select 1 from pets.profiles p where p.user_id = me);
end;
$$;

-- The functions of oevPets that name people now also give their picture. The columns change, so they are made again.
drop function pets.my_friends();
create function pets.my_friends() returns table (user_id uuid, username text, display_name text, state text, avatar_path text)
language sql stable security definer
set search_path = ''
as $$
  select p.user_id, p.username, p.display_name, known.state, p.avatar_path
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

drop function pets.feed(timestamptz);
create function pets.feed(p_before timestamptz default null)
returns table (
  id uuid, user_id uuid, username text, display_name text, created_at timestamptz, body text, photo_path text,
  walk_day date, walk_minutes integer, walk_distance_m integer, pet_names text[], hearts integer, hearted boolean, comments integer,
  avatar_path text
)
language sql stable security definer
set search_path = ''
as $$
  select p.id, p.user_id, a.username, a.display_name, p.created_at, p.body, p.photo_path,
    p.walk_day, p.walk_minutes, p.walk_distance_m, p.pet_names,
    (select count(*)::integer from pets.hearts h where h.post_id = p.id),
    exists (select 1 from pets.hearts h where h.post_id = p.id and h.user_id = auth.uid()),
    (select count(*)::integer from pets.comments c where c.post_id = p.id and pets_private.can_see_comment(c.id)),
    a.avatar_path
  from pets.posts p
  join pets.profiles a using (user_id)
  where (p_before is null or p.created_at < p_before) and pets_private.can_see_post(p.id)
  order by p.created_at desc
  limit 20;
$$;

drop function pets.post_comments(uuid);
create function pets.post_comments(p_post uuid)
returns table (id uuid, user_id uuid, username text, display_name text, created_at timestamptz, body text, avatar_path text)
language sql stable security definer
set search_path = ''
as $$
  select c.id, c.user_id, a.username, a.display_name, c.created_at, c.body, a.avatar_path
  from pets.comments c
  join pets.profiles a using (user_id)
  where c.post_id = p_post and pets_private.can_see_comment(c.id)
  order by c.created_at;
$$;
revoke execute on function pets.my_friends(), pets.feed(timestamptz), pets.post_comments(uuid) from public, anon;
grant execute on function pets.my_friends(), pets.feed(timestamptz), pets.post_comments(uuid) to authenticated;

-- For the function delete-account: the picture belongs to the login, so it goes only with the last app.
create function public.is_last_app(p_user uuid, p_app text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select not exists (select 1 from shared.members m where m.user_id = p_user and m.app <> p_app);
$$;
revoke execute on function public.is_last_app(uuid, text) from public, anon, authenticated;
grant execute on function public.is_last_app(uuid, text) to service_role;
