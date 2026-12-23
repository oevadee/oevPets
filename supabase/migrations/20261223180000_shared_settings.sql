-- The settings that belong to the person and not to one app: the color theme, and dark, light or the device's own.
-- Whoever picks Hot Pink in one app gets it in every app that uses this login. A setting that only one app has stays
-- in the schema of that app.
create table shared.settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- An id from oevDesignSystem, such as 'hotPink'. Not a list here, so that a new theme needs no migration: an app
  -- that does not know it keeps the one it has.
  accent_theme text check (accent_theme ~ '^[a-zA-Z]{2,30}$'),
  accent_theme_at timestamptz,
  preference text check (preference in ('dark', 'light', 'system')),
  preference_at timestamptz
);
alter table shared.settings enable row level security;
revoke all on shared.settings from public, anon, authenticated;

-- Such as {"accentTheme": "hotPink", "preference": "dark"}, the names of the design system. Null is never chosen.
create function shared.settings_of(p_user uuid) returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object('accentTheme', s.accent_theme, 'preference', s.preference)
  from (select p_user as id) me left join shared.settings s on s.user_id = me.id;
$$;

-- Saves what is not null, and answers with what counts now. The newest choice wins, each setting on its own, so that a
-- phone that was offline does not undo a later choice. Harmless to repeat.
create function shared.save_settings(p_user uuid, p_accent_theme text, p_preference text, p_seconds_ago double precision) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  -- How long ago, and not when: the clock of a phone may be wrong. At most some 300 years, never in the future.
  changed timestamptz := now() - make_interval(secs => least(greatest(coalesce(p_seconds_ago, 0), 0), 1e10));
begin
  if p_user is null then raise exception 'signed out' using errcode = '28000'; end if;
  insert into shared.settings as s (user_id, accent_theme, accent_theme_at, preference, preference_at)
  values (
    p_user,
    p_accent_theme, case when p_accent_theme is not null then changed end,
    p_preference, case when p_preference is not null then changed end
  )
  on conflict (user_id) do update set
    accent_theme = case when excluded.accent_theme_at >= coalesce(s.accent_theme_at, '-infinity') then excluded.accent_theme else s.accent_theme end,
    accent_theme_at = greatest(s.accent_theme_at, excluded.accent_theme_at),
    preference = case when excluded.preference_at >= coalesce(s.preference_at, '-infinity') then excluded.preference else s.preference end,
    preference_at = greatest(s.preference_at, excluded.preference_at);
  return shared.settings_of(p_user);
end;
$$;
revoke execute on function shared.settings_of(uuid), shared.save_settings(uuid, text, text, double precision)
  from public, anon, authenticated;

-- The same two functions in the schema of every app, as an app reaches `shared` only through its own.
do $$
declare
  app text;
begin
  foreach app in array array['public', 'pets', 'body'] loop
    execute format($f$
      create function %1$I.my_settings() returns jsonb
      language plpgsql stable security definer
      set search_path = ''
      as $b$
      begin
        if auth.uid() is null then raise exception 'signed out' using errcode = '28000'; end if;
        return shared.settings_of(auth.uid());
      end;
      $b$;
      create function %1$I.save_settings(
        p_accent_theme text default null, p_preference text default null, p_seconds_ago double precision default 0
      ) returns jsonb
      language sql security definer
      set search_path = ''
      as $b$
        select shared.save_settings(auth.uid(), p_accent_theme, p_preference, p_seconds_ago);
      $b$;
      revoke execute on function %1$I.my_settings(), %1$I.save_settings(text, text, double precision) from public, anon;
      grant execute on function %1$I.my_settings(), %1$I.save_settings(text, text, double precision) to authenticated;
    $f$, app);
  end loop;
end;
$$;
