-- oevFits on a login that other apps use too: leaving deletes only what oevFits has, and admins see only its people.

-- Deletes everything that oevFits has about somebody. The photos go before, through the storage API.
create function public.delete_fits_data(p_user uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  delete from public.comments where user_id = p_user;
  delete from public.hearts where user_id = p_user;
  delete from public.posts where user_id = p_user;
  delete from public.friendships where p_user in (requester, addressee);
  delete from public.ratings where user_id = p_user;
  delete from public.wears where user_id = p_user;
  delete from public.outfits where user_id = p_user;
  delete from public.garment_photos where user_id = p_user;
  delete from public.garments where user_id = p_user;
  delete from public.category_requests where user_id = p_user;
  delete from public.accounts where user_id = p_user;
  delete from public.profiles where user_id = p_user;
  delete from public.admins where user_id = p_user;
end;
$$;

-- For the function delete-account, after it deleted the photos. True when the login is gone too.
create function public.leave_fits(p_user uuid) returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  perform public.delete_fits_data(p_user);
  return shared.leave_app(p_user, 'fits');
end;
$$;
revoke execute on function public.delete_fits_data(uuid), public.leave_fits(uuid) from public, anon, authenticated;
grant execute on function public.leave_fits(uuid) to service_role;

-- Such as {oevPets}. Empty when the login is only for oevFits.
create function public.my_other_apps() returns text[]
language sql stable security definer
set search_path = ''
as $$
  select shared.other_apps(auth.uid(), 'fits');
$$;
revoke execute on function public.my_other_apps() from public, anon;
grant execute on function public.my_other_apps() to authenticated;

-- Everyone who uses oevFits. Counts only: what they own is theirs.
create or replace function public.admin_users()
returns table (
  user_id uuid, email text, username text, display_name text, joined_at timestamptz,
  last_sign_in_at timestamptz, last_active date, garments integer, days_worn integer, requests integer
)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  return query
    select u.id, u.email::text, a.username, coalesce(nullif(a.display_name, ''), p.display_name, ''),
      m.joined_at, u.last_sign_in_at,
      (select max(w.date) from public.wears w where w.user_id = u.id and w.deleted_at is null),
      (select count(*)::integer from public.garments g where g.user_id = u.id and g.deleted_at is null),
      (select count(distinct w.date)::integer from public.wears w where w.user_id = u.id and w.deleted_at is null),
      (select count(*)::integer from public.category_requests r where r.user_id = u.id)
    from shared.members m
    join auth.users u on u.id = m.user_id
    left join public.accounts a on a.user_id = u.id
    left join public.profiles p on p.user_id = u.id and p.id = 'me'
    where m.app = 'fits'
    order by m.joined_at desc;
end;
$$;

-- Totals across everyone who uses oevFits, as one JSON object.
create or replace function public.admin_stats()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if not public.is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  select jsonb_build_object(
    'users', (select count(*) from shared.members where app = 'fits'),
    'new_7d', (select count(*) from shared.members where app = 'fits' and joined_at > now() - interval '7 days'),
    'new_30d', (select count(*) from shared.members where app = 'fits' and joined_at > now() - interval '30 days'),
    'active_7d', (select count(distinct user_id) from public.wears
                  where deleted_at is null and date > current_date - 7),
    'active_30d', (select count(distinct user_id) from public.wears
                   where deleted_at is null and date > current_date - 30),
    'garments', (select count(*) from public.garments where deleted_at is null),
    'days_worn', (select count(*) from (select distinct user_id, date from public.wears where deleted_at is null) d),
    'ratings', (select count(*) from public.ratings where deleted_at is null),
    'friendships', (select count(*) from public.friendships where status = 'accepted'),
    'posts', (select count(*) from public.posts),
    'pending_requests', (select count(*) from public.category_requests where status = 'pending'),
    'signups', coalesce((
      select jsonb_agg(jsonb_build_object('week', week, 'count', n) order by week)
      from (
        select gs::date as week,
          (select count(*) from shared.members m
           where m.app = 'fits' and m.joined_at >= gs and m.joined_at < gs + interval '7 days') as n
        from generate_series(date_trunc('week', now()) - interval '11 weeks', date_trunc('week', now()), interval '7 days') gs
      ) s
    ), '[]'),
    'active_weekly', coalesce((
      select jsonb_agg(jsonb_build_object('week', week, 'count', n) order by week)
      from (
        select gs::date as week,
          (select count(distinct w.user_id) from public.wears w
           where w.deleted_at is null and w.date >= gs::date and w.date < (gs + interval '7 days')::date) as n
        from generate_series(date_trunc('week', now()) - interval '11 weeks', date_trunc('week', now()), interval '7 days') gs
      ) s
    ), '[]'),
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object('category', category, 'garments', n, 'users', people) order by n desc)
      from (
        select category, count(*) as n, count(distinct user_id) as people
        from public.garments where deleted_at is null group by category
      ) c
    ), '[]')
  ) into result;
  return result;
end;
$$;
