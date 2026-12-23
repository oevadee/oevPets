-- Taking everything along, and leaving for good.

-- Everything that the caller may read, as one object with a list for each table. Without `security definer`,
-- so the access rules decide. A new table is in it by itself.
create function public.export_data() returns jsonb
language plpgsql stable
set search_path = ''
as $$
declare
  everything jsonb := '{}';
  name text;
  found_rows jsonb;
begin
  for name in
    select c.relname from pg_catalog.pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and has_table_privilege(c.oid, 'select')
    order by c.relname
  loop
    execute format('select coalesce(jsonb_agg(to_jsonb(r)), ''[]'') from public.%I r', name) into found_rows;
    everything := everything || jsonb_build_object(name, found_rows);
  end loop;
  return everything;
end;
$$;

-- Deletes the caller's account. A household of only them goes with everything in it. A household with others
-- stays, with what the caller logged but without their name, and gets a new owner if it would have none.
-- The app deletes the photos before, as SQL may not. The same rules, in words, are in packages/core.
create function public.delete_account() returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'signed out' using errcode = '28000'; end if;
  -- Locked, so that nobody joins or leaves at the same moment.
  perform 1 from public.households h
    where h.id in (select m.household_id from public.household_members m where m.user_id = me)
    order by h.id for update;

  delete from public.households h
  where exists (select 1 from public.household_members m where m.household_id = h.id and m.user_id = me)
    and not exists (select 1 from public.household_members m where m.household_id = h.id and m.user_id <> me);

  -- Whoever has been there longest.
  update public.household_members heir set role = 'owner'
  from (
    select distinct on (m.household_id) m.household_id, m.user_id
    from public.household_members m
    where m.user_id <> me
      and exists (select 1 from public.household_members mine where mine.household_id = m.household_id and mine.user_id = me)
      and not exists (
        select 1 from public.household_members o
        where o.household_id = m.household_id and o.role = 'owner' and o.user_id <> me
      )
    order by m.household_id, m.joined_at, m.user_id
  ) next
  where heir.household_id = next.household_id and heir.user_id = next.user_id;

  delete from auth.users u where u.id = me;
end;
$$;

revoke execute on function public.export_data(), public.delete_account() from public, anon;
grant execute on function public.export_data(), public.delete_account() to authenticated;
