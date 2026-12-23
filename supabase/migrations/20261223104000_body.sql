-- oevBody. Food, training and weight stay on the phone. This only knows who uses the app, and how often somebody
-- asked the coach or sent a photo, as each of those costs money.
create schema body;
grant usage on schema body to anon, authenticated, service_role;

create table body.turns (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  kind text not null check (kind in ('coach', 'food-photo')),
  count integer not null default 1,
  primary key (day, kind, user_id)
);
create index turns_user on body.turns (user_id);
alter table body.turns enable row level security;
revoke all on body.turns from anon, authenticated;

-- 'ok', 'limit' when this person had enough today, or 'busy' when everybody together did.
create function body.take_turn(p_kind text) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  each_person constant integer := case p_kind when 'coach' then 20 else 40 end;
  everybody constant integer := 300;
begin
  if me is null then raise exception 'signed out' using errcode = '28000'; end if;
  -- One at a time, so that the counts hold.
  perform pg_advisory_xact_lock(hashtextextended('body.take_turn', 0));
  if (select t.count from body.turns t where t.user_id = me and t.day = current_date and t.kind = p_kind) >= each_person then
    return 'limit';
  end if;
  if (select sum(t.count) from body.turns t where t.day = current_date) >= everybody then return 'busy'; end if;
  insert into body.turns as t (user_id, kind) values (me, p_kind)
    on conflict (day, kind, user_id) do update set count = t.count + 1;
  perform shared.join_app(me, 'body');
  return 'ok';
end;
$$;

-- After signing in to oevBody. Harmless to repeat.
create function body.join_app() returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'signed out' using errcode = '28000'; end if;
  perform shared.join_app(auth.uid(), 'body');
end;
$$;

-- Such as {oevFits}. Empty when the login is only for oevBody.
create function body.my_other_apps() returns text[]
language sql stable security definer
set search_path = ''
as $$
  select shared.other_apps(auth.uid(), 'body');
$$;

-- For the function delete-account. True when the login is gone too.
create function body.leave_body(p_user uuid) returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  delete from body.turns t where t.user_id = p_user;
  return shared.leave_app(p_user, 'body');
end;
$$;

revoke execute on all functions in schema body from public, anon, authenticated;
grant execute on function body.take_turn(text), body.join_app(), body.my_other_apps() to authenticated;
grant execute on function body.leave_body(uuid) to service_role;
