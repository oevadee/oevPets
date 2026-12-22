begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

create function pg_temp.sign_in(id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000000000' || id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.pets(variadic ids text[]) returns uuid[] language sql as $$
  select array_agg(('20000000-0000-0000-0000-00000000000' || id)::uuid) from unnest(ids) id;
$$;
create function pg_temp.item(id text, is_new boolean, home text, name text, pets uuid[], kind text default 'toy', type text default null,
  washable boolean default true, wash_days integer default 30, fit_days integer default null)
returns void language sql as $$
  select public.save_item(('30000000-0000-0000-0000-00000000000' || id)::uuid, ('10000000-0000-0000-0000-00000000000' || home)::uuid,
    is_new, kind, type, name, ' Rope ', null, washable, wash_days, fit_days, pets);
$$;
create function pg_temp.wash(id text, home text, day date, person text, variadic items text[]) returns void language sql as $$
  select public.save_wash(('40000000-0000-0000-0000-00000000000' || id)::uuid, ('10000000-0000-0000-0000-00000000000' || home)::uuid,
    day, ('00000000-0000-0000-0000-00000000000' || person)::uuid,
    (select array_agg(('30000000-0000-0000-0000-00000000000' || item)::uuid) from unnest(items) item));
$$;
create function pg_temp.fit(home text, item text, pet text) returns void language sql as $$
  insert into public.fit_checks (id, household_id, item_id, pet_id, checked_on, result)
  values (gen_random_uuid(), ('10000000-0000-0000-0000-00000000000' || home)::uuid, ('30000000-0000-0000-0000-00000000000' || item)::uuid,
    ('20000000-0000-0000-0000-00000000000' || pet)::uuid, '2026-12-20', 'good');
$$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'eve@example.com');
insert into profiles (user_id, username, display_name) values
  ('00000000-0000-0000-0000-00000000000a', 'ana.test', 'Ana'),
  ('00000000-0000-0000-0000-00000000000c', 'eve.test', 'Eve');
insert into households (id, name, time_zone) values
  ('10000000-0000-0000-0000-000000000001', 'Home', 'Europe/Warsaw'),
  ('10000000-0000-0000-0000-000000000002', 'Eve', 'Europe/Warsaw');
insert into household_members (household_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'owner'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000c', 'owner');
insert into pets (id, household_id, species, name) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'dog', 'Rex'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'dog', 'Luna'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', 'dog', 'Max');

set local role authenticated;
select pg_temp.sign_in('a');
select lives_ok($$select pg_temp.item('1', true, '1', ' Ball ', pg_temp.pets('1', '2'))$$, 'a member adds a toy for two dogs');
select results_eq('select name, material, size from items', $$values ('Ball', 'Rope', '')$$, 'without spaces around the words');
select is((select count(*) from item_pets), 2::bigint, 'with both dogs');
select lives_ok($$select pg_temp.item('1', false, '1', 'Red ball', pg_temp.pets('1'))$$, 'it can be changed');
select results_eq('select name, (select count(*) from item_pets) from items', $$values ('Red ball', 1::bigint)$$, 'with its pets');
select lives_ok($$select pg_temp.item('1', true, '1', 'Ball', pg_temp.pets('1', '2'))$$, 'adding it a second time is harmless');
select is((select name from items), 'Red ball', 'and undoes no change');
select lives_ok($$select pg_temp.item('2', true, '1', 'Collar', pg_temp.pets('1'), 'gear', 'collar', true, null, 30)$$, 'gear has a type and fit checks');
select throws_ok($$select pg_temp.item('3', true, '1', 'X', '{}')$$, '22023', null, 'an item needs a pet');
select throws_ok($$select pg_temp.item('3', true, '1', 'X', pg_temp.pets('3'))$$, '23503', null, 'of this household');
select throws_ok($$select pg_temp.item('3', false, '1', 'X', pg_temp.pets('1'))$$, 'P0002', null, 'an item that is not there cannot be changed');
select throws_ok($$select pg_temp.item('3', true, '1', 'X', pg_temp.pets('1'), 'gear')$$, '23514', null, 'gear needs a type');
select throws_ok($$select pg_temp.item('3', true, '1', 'X', pg_temp.pets('1'), washable => false)$$, '23514', null, 'what cannot be washed has no wash days');
select throws_ok($$select pg_temp.item('3', true, '1', 'X', pg_temp.pets('1'), fit_days => 7)$$, '23514', null, 'a toy has no fit checks');
select throws_ok($$update items set name = 'X'$$, '42501', null, 'nobody goes around the function');

select lives_ok($$select pg_temp.wash('1', '1', '2026-12-20', 'a', '1', '2')$$, 'both go into one wash');
select is((select count(*) from wash_items), 2::bigint, 'and both are in it');
select lives_ok($$select pg_temp.wash('1', '1', '2026-12-21', 'a', '1')$$, 'sending it a second time is harmless');
select is((select washed_on from washes), '2026-12-20'::date, 'and changes nothing');
select throws_ok($$select save_wash(gen_random_uuid(), '10000000-0000-0000-0000-000000000001', '2026-12-20', null, '{}')$$, '22023', null, 'a wash needs an item');
select throws_ok($$select pg_temp.wash('2', '1', (now() + interval '3 days')::date, 'a', '1')$$, '22023', null, 'and is not in the future');
select throws_ok($$select pg_temp.wash('2', '1', '2026-12-20', 'c', '1')$$, 'P0001', null, 'and is done by somebody at home');
select lives_ok($$select pg_temp.fit('1', '2', '1')$$, 'a fit check is logged');
select throws_ok($$select pg_temp.fit('1', '2', '3')$$, '23503', null, 'but not for the pet of others');

select pg_temp.sign_in('c');
select is_empty($$select id from items union all select item_id from item_pets union all select id from washes
  union all select wash_id from wash_items union all select id from fit_checks$$, 'an outsider sees nothing');
select throws_ok($$select pg_temp.item('4', true, '1', 'X', pg_temp.pets('1'))$$, 'P0001', null, 'cannot add an item there');
select throws_ok($$select pg_temp.item('1', false, '2', 'X', pg_temp.pets('3'))$$, 'P0001', null, 'or take one over');
select throws_ok($$select pg_temp.wash('2', '2', '2026-12-20', 'c', '1')$$, '23503', null, 'or wash it at home');
select throws_ok($$select pg_temp.fit('1', '2', '1')$$, '42501', null, 'or check its fit');
update items set retired_at = now();
select delete_wash('40000000-0000-0000-0000-000000000001');

select pg_temp.sign_in('a');
select results_eq('select (select count(*) from items where retired_at is null), (select count(*) from washes where deleted_at is null)',
  $$values (2::bigint, 1::bigint)$$, 'or retire an item or delete a wash');
select lives_ok($$select delete_wash('40000000-0000-0000-0000-000000000001')$$, 'a member deletes a wash');
select isnt((select deleted_at from washes), null, 'which only hides it');
select lives_ok($$select pg_temp.wash('1', '1', '2026-12-20', 'a', '1')$$, 'a late second copy');
select isnt((select deleted_at from washes), null, 'does not bring it back');

reset role;
set local role anon;
select throws_ok('select * from items', '42501', null, 'signed out, there is nothing');

select * from finish();
rollback;
