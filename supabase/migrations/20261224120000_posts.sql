-- Walks and photos that somebody chose to share with their friends, with hearts and comments. A post holds a copy of
-- what was shared, so friends never read the tables of a household.

create table public.posts (
  -- Made in the app, so that sending a post twice is harmless.
  id uuid primary key,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  body text not null default '' check (char_length(body) <= 500),
  -- <user>/<post>.jpg in the bucket posts.
  photo_path text,
  -- Of a walk: the day, without the time, as that would tell when nobody is home.
  walk_id uuid references public.walks (id) on delete set null,
  walk_day date,
  walk_minutes integer,
  walk_distance_m integer,
  pet_names text[] not null default '{}',
  check (photo_path is not null or walk_day is not null),
  check ((walk_day is null) = (walk_minutes is null)),
  unique (user_id, walk_id)
);
create index posts_latest on public.posts (user_id, created_at desc);
create index posts_walk on public.posts (walk_id) where walk_id is not null;
create index posts_photo on public.posts (photo_path) where photo_path is not null;

create table public.hearts (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index hearts_user on public.hearts (user_id);

create table public.comments (
  id uuid primary key,
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  body text not null check (char_length(btrim(body)) between 1 and 500)
);
create index comments_post on public.comments (post_id, created_at);
create index comments_user on public.comments (user_id);

-- Read by whoever runs the app, in the Supabase dashboard. Without foreign keys to the post and the comment, and with a
-- copy of the words, so that deleting those does not hide what was reported.
create table public.reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  reporter uuid references public.profiles (user_id) on delete set null,
  author uuid references public.profiles (user_id) on delete set null,
  post_id uuid not null,
  comment_id uuid,
  reason text not null check (reason in ('spam', 'unkind', 'harmful', 'other')),
  body text not null,
  photo_path text,
  unique nulls not distinct (reporter, post_id, comment_id)
);
create index reports_author on public.reports (author);

alter table public.posts enable row level security;
alter table public.hearts enable row level security;
alter table public.comments enable row level security;
alter table public.reports enable row level security;
revoke all on public.posts, public.hearts, public.comments, public.reports from anon, authenticated;
-- Only one's own, for the export. Friends read through the functions below.
grant select on public.posts, public.hearts, public.comments, public.reports to authenticated;
create policy "Owner reads" on public.posts for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner reads" on public.hearts for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner reads" on public.comments for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner reads" on public.reports for select to authenticated using ((select auth.uid()) = reporter);

-- The caller's own, and those of friends that the caller did not report.
create function private.can_see_post(p_post uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.posts p
    where p.id = p_post and (
      p.user_id = (select auth.uid())
      or (
        private.is_friend(p.user_id)
        and not exists (
          select 1 from public.reports r
          where r.reporter = (select auth.uid()) and r.post_id = p.id and r.comment_id is null
        )
      )
    )
  );
$$;

-- Two people who comment on the same friend may have blocked each other.
create function private.is_blocked(p_user uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks b
    where (b.blocker = (select auth.uid()) and b.blocked = p_user) or (b.blocker = p_user and b.blocked = (select auth.uid()))
  );
$$;

create function private.can_see_comment(p_comment uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.comments c
    where c.id = p_comment and private.can_see_post(c.post_id) and not private.is_blocked(c.user_id)
      and not exists (select 1 from public.reports r where r.reporter = (select auth.uid()) and r.comment_id = c.id)
  );
$$;

create function private.is_photo_of_seen_post(p_path text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.posts p where p.photo_path = p_path and private.can_see_post(p.id));
$$;
revoke execute on function private.can_see_post(uuid), private.is_blocked(uuid), private.can_see_comment(uuid),
  private.is_photo_of_seen_post(text) from public, anon;
grant execute on function private.is_photo_of_seen_post(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('posts', 'posts', false, 5242880, array['image/jpeg']);
create policy "Owner reads post photos" on storage.objects for select to authenticated
  using (bucket_id = 'posts' and split_part(name, '/', 1) = (select auth.uid())::text);
create policy "Friends read post photos" on storage.objects for select to authenticated
  using (bucket_id = 'posts' and private.is_photo_of_seen_post(name));
create policy "Owner adds post photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'posts' and split_part(name, '/', 1) = (select auth.uid())::text);
create policy "Owner deletes post photos" on storage.objects for delete to authenticated
  using (bucket_id = 'posts' and split_part(name, '/', 1) = (select auth.uid())::text);

-- Shares a photo, a walk or both. The photo is in the bucket before. What friends see of the walk is copied here, so
-- the app cannot send more than that. Harmless to repeat, also for a walk that is shared already.
create function public.share_post(p_id uuid, p_body text, p_photo boolean, p_walk uuid default null) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  walk public.walks;
begin
  if me is null then raise exception 'signed out' using errcode = '28000'; end if;
  -- One at a time for each caller, so that the count below holds.
  perform pg_advisory_xact_lock(hashtextextended('share_post:' || me, 0));
  if exists (select 1 from public.posts p where p.user_id = me and (p.id = p_id or p.walk_id = p_walk)) then return; end if;
  if (select count(*) from public.posts p where p.user_id = me and p.created_at > now() - interval '1 day') >= 50 then
    raise exception 'too many posts' using errcode = 'P0001';
  end if;
  if p_walk is not null then
    select * into walk from public.walks w where w.id = p_walk and w.deleted_at is null and private.is_member(w.household_id);
    if not found then raise exception 'no such walk' using errcode = 'P0002'; end if;
  end if;
  insert into public.posts (id, user_id, body, photo_path, walk_id, walk_day, walk_minutes, walk_distance_m, pet_names)
  values (
    p_id, me, btrim(coalesce(p_body, '')), case when p_photo then me || '/' || p_id || '.jpg' end, walk.id,
    (select (walk.started_at at time zone h.time_zone)::date from public.households h where h.id = walk.household_id),
    case when walk.id is not null then greatest(1, round(extract(epoch from walk.ended_at - walk.started_at) / 60)) end,
    walk.distance_m,
    array(
      select p.name from public.walk_pets wp join public.pets p on p.household_id = wp.household_id and p.id = wp.pet_id
      where wp.walk_id = walk.id order by p.name
    )
  );
end;
$$;

-- With its hearts and comments. The app deletes the photo.
create function public.delete_post(p_id uuid) returns void
language sql security definer
set search_path = ''
as $$
  delete from public.posts p where p.id = p_id and p.user_id = auth.uid();
$$;

-- What the caller and their friends shared, newest first, from before a moment.
create function public.feed(p_before timestamptz default null)
returns table (
  id uuid, user_id uuid, username text, display_name text, created_at timestamptz, body text, photo_path text,
  walk_day date, walk_minutes integer, walk_distance_m integer, pet_names text[], hearts integer, hearted boolean, comments integer
)
language sql stable security definer
set search_path = ''
as $$
  select p.id, p.user_id, a.username, a.display_name, p.created_at, p.body, p.photo_path,
    p.walk_day, p.walk_minutes, p.walk_distance_m, p.pet_names,
    (select count(*)::integer from public.hearts h where h.post_id = p.id),
    exists (select 1 from public.hearts h where h.post_id = p.id and h.user_id = auth.uid()),
    (select count(*)::integer from public.comments c where c.post_id = p.id and private.can_see_comment(c.id))
  from public.posts p
  join public.profiles a using (user_id)
  where (p_before is null or p.created_at < p_before) and private.can_see_post(p.id)
  order by p.created_at desc
  limit 20;
$$;

create function public.set_heart(p_post uuid, p_on boolean) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not private.can_see_post(p_post) then raise exception 'no such post' using errcode = 'P0002'; end if;
  if p_on then
    insert into public.hearts (post_id, user_id) values (p_post, auth.uid()) on conflict do nothing;
  else
    delete from public.hearts h where h.post_id = p_post and h.user_id = auth.uid();
  end if;
end;
$$;

-- Oldest first.
create function public.post_comments(p_post uuid)
returns table (id uuid, user_id uuid, username text, display_name text, created_at timestamptz, body text)
language sql stable security definer
set search_path = ''
as $$
  select c.id, c.user_id, a.username, a.display_name, c.created_at, c.body
  from public.comments c
  join public.profiles a using (user_id)
  where c.post_id = p_post and private.can_see_comment(c.id)
  order by c.created_at;
$$;

create function public.add_comment(p_id uuid, p_post uuid, p_body text) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not private.can_see_post(p_post) then raise exception 'no such post' using errcode = 'P0002'; end if;
  perform pg_advisory_xact_lock(hashtextextended('add_comment:' || auth.uid(), 0));
  if exists (select 1 from public.comments c where c.id = p_id and c.user_id = auth.uid()) then return; end if;
  if (select count(*) from public.comments c where c.post_id = p_post and c.user_id = auth.uid()) >= 100 then
    raise exception 'too many comments' using errcode = 'P0001';
  end if;
  insert into public.comments (id, post_id, user_id, body) values (p_id, p_post, auth.uid(), btrim(p_body));
end;
$$;

-- Whoever wrote it, or whose post it is on.
create function public.delete_comment(p_id uuid) returns void
language sql security definer
set search_path = ''
as $$
  delete from public.comments c using public.posts p
  where c.id = p_id and p.id = c.post_id and auth.uid() in (c.user_id, p.user_id);
$$;

-- Reports a post, or a comment on it. The caller no longer sees it. Harmless to repeat.
create function public.report(p_post uuid, p_comment uuid, p_reason text) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_comment is null then
    insert into public.reports (reporter, author, post_id, reason, body, photo_path)
    select auth.uid(), p.user_id, p.id, p_reason, p.body, p.photo_path from public.posts p
    where p.id = p_post and p.user_id <> auth.uid() and private.can_see_post(p.id)
    on conflict do nothing;
  else
    insert into public.reports (reporter, author, post_id, comment_id, reason, body)
    select auth.uid(), c.user_id, c.post_id, c.id, p_reason, c.body from public.comments c
    where c.id = p_comment and c.post_id = p_post and c.user_id <> auth.uid() and private.can_see_comment(c.id)
    on conflict do nothing;
  end if;
end;
$$;

-- As before. Also takes away what the two left on each other's posts.
create or replace function public.block_person(p_user uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'signed out' using errcode = '28000'; end if;
  insert into public.blocks (blocker, blocked) values (me, p_user) on conflict do nothing;
  perform public.remove_friend(p_user);
  delete from public.hearts h using public.posts p
    where p.id = h.post_id and ((h.user_id = p_user and p.user_id = me) or (h.user_id = me and p.user_id = p_user));
  delete from public.comments c using public.posts p
    where p.id = c.post_id and ((c.user_id = p_user and p.user_id = me) or (c.user_id = me and p.user_id = p_user));
end;
$$;

revoke execute on function public.share_post(uuid, text, boolean, uuid), public.delete_post(uuid), public.feed(timestamptz),
  public.set_heart(uuid, boolean), public.post_comments(uuid), public.add_comment(uuid, uuid, text), public.delete_comment(uuid),
  public.report(uuid, uuid, text) from public, anon;
grant execute on function public.share_post(uuid, text, boolean, uuid), public.delete_post(uuid), public.feed(timestamptz),
  public.set_heart(uuid, boolean), public.post_comments(uuid), public.add_comment(uuid, uuid, text), public.delete_comment(uuid),
  public.report(uuid, uuid, text) to authenticated;
