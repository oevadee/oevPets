-- One row per person: the username that others find them by, and the name they see.
-- Nobody writes here directly. save_profile below checks the username and says what is wrong with it.
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- Always lowercase, so that Rex and rex cannot be two people. The same rule is in packages/core.
  username text not null unique check (username ~ '^[a-z0-9_.]{3,20}$'),
  display_name text not null check (display_name = btrim(display_name) and char_length(display_name) between 1 and 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
create policy "Owner reads" on public.profiles for select to authenticated
  using ((select auth.uid()) = user_id);

-- 'ok', 'taken', 'bad-username' or 'bad-name'. Makes the caller's profile, or changes it.
create function public.save_profile(p_username text, p_display_name text) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  wanted text := lower(btrim(coalesce(p_username, '')));
  shown text := btrim(coalesce(p_display_name, ''));
begin
  if me is null then raise exception 'signed out' using errcode = '28000'; end if;
  if wanted !~ '^[a-z0-9_.]{3,20}$' then return 'bad-username'; end if;
  if char_length(shown) not between 1 and 40 then return 'bad-name'; end if;
  insert into public.profiles (user_id, username, display_name)
  values (me, wanted, shown)
  on conflict (user_id) do update
    set username = excluded.username, display_name = excluded.display_name, updated_at = now();
  return 'ok';
exception when unique_violation then
  return 'taken';
end;
$$;
revoke execute on function public.save_profile(text, text) from public, anon;
grant execute on function public.save_profile(text, text) to authenticated;
