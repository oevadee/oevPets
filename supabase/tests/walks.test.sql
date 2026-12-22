begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

create function pg_temp.sign_in(id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000000000' || id, 'role', 'authenticated')::text, true);
$$;
-- A walk of half an hour on 1 December. `at` is when it starts.
create function pg_temp.walk(id text, is_new boolean, home text, at text, pets jsonb, walker text default null, metres integer default null)
returns void language sql as $$
  select public.save_walk(('30000000-0000-0000-0000-00000000000' || id)::uuid, ('10000000-0000-0000-0000-00000000000' || home)::uuid, is_new,
    ('2026-12-01 ' || at || '+01')::timestamptz, ('2026-12-01 ' || at || '+01')::timestamptz + interval '30 minutes',
    metres, ' Sunny ', ('00000000-0000-0000-0000-00000000000' || walker)::uuid, pets);
$$;
create function pg_temp.pets(variadic ids text[]) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('pet_id', '20000000-0000-0000-0000-00000000000' || id, 'pee', true)) from unnest(ids) id;
$$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'eve@example.com');
insert into profiles (user_id, username, display_name) values
  ('00000000-0000-0000-0000-00000000000a', 'ana.test', 'Ana'),
  ('00000000-0000-0000-0000-00000000000b', 'ben.test', 'Ben'),
  ('00000000-0000-0000-0000-00000000000c', 'eve.test', 'Eve');
insert into households (id, name, time_zone) values
  ('10000000-0000-0000-0000-000000000001', 'Home', 'Europe/Warsaw'),
  ('10000000-0000-0000-0000-000000000002', 'Eve', 'Europe/Warsaw');
insert into household_members (household_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'owner'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'member'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000c', 'owner');
insert into pets (id, household_id, species, name) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'dog', 'Rex'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'dog', 'Luna'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', 'dog', 'Max');

set local role authenticated;
select pg_temp.sign_in('a');
select lives_ok($$select pg_temp.walk('1', true, '1', '08:00', pg_temp.pets('1', '2'), 'a', 1200)$$, 'a member adds a walk with two dogs');
select is((select count(*) from walk_pets where pee and not poop), 2::bigint, 'and what each of them did');
select is((select note from walks), 'Sunny', 'without spaces around the note');
select lives_ok($$select pg_temp.walk('1', false, '1', '09:00', pg_temp.pets('1'), 'b')$$, 'the walk can be changed');
select results_eq('select started_at, walker_id from walks', $$values ('2026-12-01 09:00+01'::timestamptz, '00000000-0000-0000-0000-00000000000b'::uuid)$$, 'with who walked');
select is((select count(*) from walk_pets), 1::bigint, 'and its pets');
select lives_ok($$select pg_temp.walk('1', true, '1', '08:00', pg_temp.pets('1', '2'), 'a')$$, 'adding it a second time is harmless');
select is((select started_at from walks), '2026-12-01 09:00+01'::timestamptz, 'and undoes no change');
select throws_ok($$select pg_temp.walk('2', true, '1', '08:00', '[]')$$, '22023', null, 'a walk needs a pet');
select throws_ok($$select pg_temp.walk('2', true, '1', '08:00', null)$$, '22023', null, 'really');
select throws_ok($$select pg_temp.walk('2', true, '1', '08:00', pg_temp.pets('3'))$$, '23503', null, 'of this household');
select throws_ok($$select pg_temp.walk('2', true, '1', '08:00', pg_temp.pets('1'), 'c')$$, 'P0001', null, 'and a walker of this household');
select throws_ok($$select pg_temp.walk('2', false, '1', '08:00', pg_temp.pets('1'))$$, 'P0002', null, 'a walk that is not there cannot be changed');
select throws_ok($$select save_walk(gen_random_uuid(), '10000000-0000-0000-0000-000000000001', true, now(), now(), null, '', null, pg_temp.pets('1'))$$, '23514', null, 'a walk takes time');
select throws_ok($$select save_walk(gen_random_uuid(), '10000000-0000-0000-0000-000000000001', true, now() - interval '25 hours', now(), null, '', null, pg_temp.pets('1'))$$, '23514', null, 'but no more than a day');
select throws_ok($$update walks set note = 'X'$$, '42501', null, 'nobody goes around the function');

select pg_temp.sign_in('c');
select is_empty('select * from walks', 'an outsider sees no walk');
select is_empty('select * from walk_pets', 'or who was on it');
select throws_ok($$select pg_temp.walk('2', true, '1', '08:00', pg_temp.pets('1'))$$, 'P0001', null, 'cannot add one there');
select throws_ok($$select pg_temp.walk('1', false, '2', '08:00', pg_temp.pets('3'))$$, 'P0001', null, 'or take one over');
select delete_walk('30000000-0000-0000-0000-000000000001');

select pg_temp.sign_in('b');
select is((select deleted_at from walks), null, 'or delete one');
reset role;
delete from household_members where user_id = '00000000-0000-0000-0000-00000000000b';
set local role authenticated;
select pg_temp.sign_in('a');
select lives_ok($$select pg_temp.walk('1', false, '1', '10:00', pg_temp.pets('1'), 'b')$$, 'somebody who left stays on their walks');
select lives_ok($$select delete_walk('30000000-0000-0000-0000-000000000001')$$, 'a member deletes a walk');
select isnt((select deleted_at from walks), null, 'which only hides it');
select throws_ok($$select pg_temp.walk('1', false, '1', '10:00', pg_temp.pets('1'))$$, 'P0002', null, 'a deleted walk stays deleted');

reset role;
set local role anon;
select throws_ok('select * from walks', '42501', null, 'signed out, there are no walks');
select throws_ok($$select delete_walk(gen_random_uuid())$$, '42501', null, 'or deleting');

select * from finish();
rollback;
