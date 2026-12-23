-- One login for every app. This schema knows who uses which app and holds the username, which is the same everywhere.
-- The API does not offer it: the apps reach it only through functions in their own schema.
create schema shared;

create table shared.apps (
  id text primary key check (id ~ '^[a-z]{2,20}$'),
  name text not null
);
insert into shared.apps (id, name) values ('fits', 'oevFits'), ('pets', 'oevPets'), ('body', 'oevBody');

create table shared.members (
  user_id uuid not null references auth.users (id) on delete cascade,
  app text not null references shared.apps (id),
  joined_at timestamptz not null default now(),
  primary key (user_id, app)
);
create index members_app on shared.members (app, joined_at);

create table shared.usernames (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_.]{3,20}$')
);

alter table shared.apps enable row level security;
alter table shared.members enable row level security;
alter table shared.usernames enable row level security;
revoke all on all tables in schema shared from public, anon, authenticated;

-- Harmless to repeat.
create function shared.join_app(p_user uuid, p_app text) returns void
language sql security definer
set search_path = ''
as $$
  insert into shared.members (user_id, app) values (p_user, p_app) on conflict do nothing;
$$;

-- Ends the use of one app, after that app deleted what it had. The login goes with the last app, so that one app never
-- takes away the account of another. True when the login is gone.
create function shared.leave_app(p_user uuid, p_app text) returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  -- Locked, so that leaving two apps at the same moment still ends the login.
  perform 1 from auth.users u where u.id = p_user for update;
  if not found then return true; end if;
  delete from shared.members m where m.user_id = p_user and m.app = p_app;
  if exists (select 1 from shared.members m where m.user_id = p_user) then return false; end if;
  delete from auth.users u where u.id = p_user;
  return true;
end;
$$;

-- The names of the other apps that somebody uses, for the question before deleting.
create function shared.other_apps(p_user uuid, p_app text) returns text[]
language sql stable security definer
set search_path = ''
as $$
  select coalesce(array_agg(a.name order by a.name), '{}')
  from shared.members m join shared.apps a on a.id = m.app
  where m.user_id = p_user and m.app <> p_app;
$$;

-- For a table with user_id and username. Claims the username for every app. When it is somebody else's, this raises
-- unique_violation, which the functions that save a username already answer with 'taken'.
create function shared.claim_username() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into shared.usernames as u (user_id, username) values (new.user_id, new.username)
  on conflict (user_id) do update set username = excluded.username where u.username <> excluded.username;
  return null;
end;
$$;

-- For a table with user_id. Whoever gets a row uses the app that is named as the argument.
create function shared.join_on_insert() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  perform shared.join_app(new.user_id, tg_argv[0]);
  return null;
end;
$$;

revoke execute on all functions in schema shared from public, anon, authenticated;

-- oevFits. Everybody who has a login today came from there.
insert into shared.members (user_id, app, joined_at) select id, 'fits', created_at from auth.users;
insert into shared.usernames (user_id, username) select user_id, username from public.accounts;

create trigger join_fits after insert on public.profiles for each row execute function shared.join_on_insert('fits');
create trigger join_fits after insert on public.accounts for each row execute function shared.join_on_insert('fits');
create trigger claim_username after insert or update of username on public.accounts
  for each row execute function shared.claim_username();

-- A username that changes in one app changes in the others.
create function shared.spread_username() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.accounts a set username = new.username, updated_at = now()
    where a.user_id = new.user_id and a.username <> new.username;
  return null;
end;
$$;
revoke execute on function shared.spread_username() from public, anon, authenticated;
create trigger spread_username after update of username on shared.usernames
  for each row execute function shared.spread_username();
