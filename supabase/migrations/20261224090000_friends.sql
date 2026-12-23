-- Friends. One asks by username, the other accepts. A friend is not a member of the household: they see only the
-- pets that somebody chose to show, and of those no more than friend_pets returns.

create table public.friendships (
  requester uuid not null references public.profiles (user_id) on delete cascade,
  addressee uuid not null references public.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  -- Null while the request is open.
  accepted_at timestamptz,
  primary key (requester, addressee),
  check (requester <> addressee)
);
-- One for each pair, whoever asked.
create unique index friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index friendships_addressee on public.friendships (addressee);

create table public.blocks (
  blocker uuid not null references public.profiles (user_id) on delete cascade,
  blocked uuid not null references public.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index blocks_blocked on public.blocks (blocked);

-- The pets that somebody shows to their friends. Each member of a household decides for their own friends.
create table public.shown_pets (
  user_id uuid not null default auth.uid(),
  household_id uuid not null,
  pet_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, pet_id),
  -- Leaving the household ends it.
  foreign key (household_id, user_id) references public.household_members (household_id, user_id) on delete cascade,
  foreign key (household_id, pet_id) references public.pets (household_id, id) on delete cascade
);
create index shown_pets_pet on public.shown_pets (household_id, pet_id);
create index shown_pets_member on public.shown_pets (household_id, user_id);

create function private.is_friend(p_user uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.friendships f
    where f.accepted_at is not null
      and least(f.requester, f.addressee) = least((select auth.uid()), p_user)
      and greatest(f.requester, f.addressee) = greatest((select auth.uid()), p_user)
  );
$$;

-- Only the photo that the pet has now, not older ones or those of things.
create function private.is_photo_of_shown_pet(p_path text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.pets p
    join public.shown_pets s on s.household_id = p.household_id and s.pet_id = p.id
    where p.photo_path = p_path and p.archived_at is null and private.is_friend(s.user_id)
  );
$$;
create index pets_photo on public.pets (photo_path) where photo_path is not null;
revoke execute on function private.is_friend(uuid), private.is_photo_of_shown_pet(text) from public, anon;
grant execute on function private.is_friend(uuid), private.is_photo_of_shown_pet(text) to authenticated;

create policy "Friends read photos of shown pets" on storage.objects for select to authenticated
  using (bucket_id = 'pet-photos' and private.is_photo_of_shown_pet(name));

alter table public.friendships enable row level security;
alter table public.blocks enable row level security;
alter table public.shown_pets enable row level security;
revoke all on public.friendships, public.blocks, public.shown_pets from anon, authenticated;

grant select on public.friendships, public.blocks to authenticated;
create policy "Both sides read" on public.friendships for select to authenticated
  using ((select auth.uid()) in (requester, addressee));
create policy "Owner reads" on public.blocks for select to authenticated using ((select auth.uid()) = blocker);

grant select, delete on public.shown_pets to authenticated;
grant insert (household_id, pet_id) on public.shown_pets to authenticated;
create policy "Owner reads" on public.shown_pets for select to authenticated using ((select auth.uid()) = user_id);
create policy "Members show" on public.shown_pets for insert to authenticated
  with check ((select auth.uid()) = user_id and (select private.is_member(household_id)));
create policy "Owner hides" on public.shown_pets for delete to authenticated using ((select auth.uid()) = user_id);

-- Friends, open requests both ways, and people the caller blocked. Whoever blocked the caller is not in it.
create function public.my_friends() returns table (user_id uuid, username text, display_name text, state text)
language sql stable security definer
set search_path = ''
as $$
  select p.user_id, p.username, p.display_name, known.state
  from (
    select case when f.requester = auth.uid() then f.addressee else f.requester end as user_id,
      case when f.accepted_at is not null then 'friend' when f.requester = auth.uid() then 'sent' else 'received' end as state
    from public.friendships f where auth.uid() in (f.requester, f.addressee)
    union all
    select b.blocked, 'blocked' from public.blocks b where b.blocker = auth.uid()
  ) known
  join public.profiles p using (user_id)
  order by lower(p.display_name), p.username;
$$;

-- What friends show the caller. Never more than a name, the species, the breed and a photo.
create function public.friend_pets()
returns table (friend_id uuid, id uuid, name text, species text, breed text, photo_path text)
language sql stable security definer
set search_path = ''
as $$
  select s.user_id, p.id, p.name, p.species, p.breed, p.photo_path
  from public.shown_pets s
  join public.pets p on p.household_id = s.household_id and p.id = s.pet_id
  where p.archived_at is null and private.is_friend(s.user_id)
  order by p.name;
$$;

-- 'sent', 'friend', 'unknown', 'blocked' or 'too-many'. When the other side asked already, this accepts. Somebody
-- who blocked the caller looks like nobody. The whole username is needed, so that nobody can look through the accounts.
create function public.request_friend(p_username text) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  other uuid;
  found_one public.friendships;
begin
  if me is null then raise exception 'signed out' using errcode = '28000'; end if;
  -- One at a time for each caller, so that the count below holds.
  perform pg_advisory_xact_lock(hashtextextended('request_friend:' || me, 0));
  select p.user_id into other from public.profiles p where p.username = lower(btrim(coalesce(p_username, '')));
  if other is null or other = me
    or not exists (select 1 from public.profiles p where p.user_id = me)
    or exists (select 1 from public.blocks b where b.blocker = other and b.blocked = me) then return 'unknown'; end if;
  if exists (select 1 from public.blocks b where b.blocker = me and b.blocked = other) then return 'blocked'; end if;

  select * into found_one from public.friendships f
    where least(f.requester, f.addressee) = least(me, other) and greatest(f.requester, f.addressee) = greatest(me, other)
    for update;
  if found_one.accepted_at is not null then return 'friend'; end if;
  if found_one.requester = me then return 'sent'; end if;
  if found_one.requester = other then
    update public.friendships f set accepted_at = now() where f.requester = other and f.addressee = me;
    return 'friend';
  end if;
  if (select count(*) from public.friendships f where f.requester = me and f.accepted_at is null) >= 50 then return 'too-many'; end if;
  -- Both may ask at the same moment. The other request then stays, to be accepted.
  insert into public.friendships (requester, addressee) values (me, other) on conflict do nothing;
  return 'sent';
end;
$$;

-- 'friend', or 'gone' when the request was taken back.
create function public.accept_friend(p_user uuid) returns text
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.friendships f set accepted_at = coalesce(f.accepted_at, now())
    where f.requester = p_user and f.addressee = auth.uid();
  return case when found then 'friend' else 'gone' end;
end;
$$;

-- Ends a friendship, declines a request or takes one back. The other side is not told.
create function public.remove_friend(p_user uuid) returns void
language sql security definer
set search_path = ''
as $$
  delete from public.friendships f
  where least(f.requester, f.addressee) = least(auth.uid(), p_user)
    and greatest(f.requester, f.addressee) = greatest(auth.uid(), p_user);
$$;

-- Ends what there was between the two, and keeps the other side from asking again. They are not told.
create function public.block_person(p_user uuid) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'signed out' using errcode = '28000'; end if;
  insert into public.blocks (blocker, blocked) values (auth.uid(), p_user) on conflict do nothing;
  perform public.remove_friend(p_user);
end;
$$;

create function public.unblock_person(p_user uuid) returns void
language sql security definer
set search_path = ''
as $$
  delete from public.blocks b where b.blocker = auth.uid() and b.blocked = p_user;
$$;

revoke execute on function public.my_friends(), public.friend_pets(), public.request_friend(text), public.accept_friend(uuid),
  public.remove_friend(uuid), public.block_person(uuid), public.unblock_person(uuid) from public, anon;
grant execute on function public.my_friends(), public.friend_pets(), public.request_friend(text), public.accept_friend(uuid),
  public.remove_friend(uuid), public.block_person(uuid), public.unblock_person(uuid) to authenticated;
