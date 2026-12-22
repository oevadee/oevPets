begin;
create extension if not exists pgtap with schema extensions;
select plan(39);

create function pg_temp.sign_in(id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000000000' || id, 'role', 'authenticated')::text, true);
$$;
-- Returns who had already logged that planned dose, if anybody.
create function pg_temp.dose(id text, who text, is_new boolean default true, offline boolean default false, day date default '2026-12-22',
  schedule text default '1', status text default 'given', medicine text default '1', home text default '1')
returns setof uuid language sql as $$
  select given_by from public.save_dose(('40000000-0000-0000-0000-00000000000' || id)::uuid, ('10000000-0000-0000-0000-00000000000' || home)::uuid,
    is_new, offline, ('50000000-0000-0000-0000-00000000000' || medicine)::uuid, ('60000000-0000-0000-0000-00000000000' || schedule)::uuid,
    case when schedule is not null then day end, case when schedule is not null then time '08:00' end,
    '1 tablet', status, '2026-12-22 08:02+01', ('00000000-0000-0000-0000-00000000000' || who)::uuid);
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
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', 'dog', 'Max');

set local role authenticated;
select pg_temp.sign_in('a');
select lives_ok($$insert into medicines (id, household_id, pet_id, name) values
  ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Apoquel'),
  ('50000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Chew')$$, 'a member adds medicines');
select throws_ok($$insert into medicines (id, household_id, pet_id, name) values
  (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003', 'Apoquel')$$, '23503', null, 'not for a pet of another household');
select lives_ok($$insert into med_schedules (id, household_id, medicine_id, dose, repeat, times, starts_on) values
  ('60000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', '1 tablet', 'days', '{08:00,20:00}', '2026-12-01')$$, 'with a schedule');
select throws_ok($$insert into med_schedules (id, household_id, medicine_id, dose, repeat, times, starts_on) values
  (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', '1 tablet', 'days', '{}', '2026-12-01')$$, '23514', null, 'which needs a time');
select throws_ok($$insert into med_schedules (id, household_id, medicine_id, dose, repeat, times, starts_on) values
  (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', '1 tablet', 'days', '{08:00,null}', '2026-12-01')$$, '23514', null, 'and only times');
select throws_ok($$update med_schedules set dose = '2 tablets'$$, '42501', null, 'the dose of a schedule never changes');

select is_empty($$select pg_temp.dose('1', 'a')$$, 'the first one logs the dose');
select is_empty($$select pg_temp.dose('1', 'a')$$, 'sending it twice is harmless');
select pg_temp.sign_in('b');
select results_eq($$select pg_temp.dose('2', 'b')$$, $$values ('00000000-0000-0000-0000-00000000000a'::uuid)$$, 'the second one hears who gave it');
select results_eq($$select pg_temp.dose('2', 'b', status => 'skipped')$$, $$values ('00000000-0000-0000-0000-00000000000a'::uuid)$$, 'also when skipping it');
select is((select count(*) from doses), 1::bigint, 'and nothing more is logged');
select is_empty($$select pg_temp.dose('3', 'b', day => '2026-12-23')$$, 'the next day is another dose');
select is_empty($$select pg_temp.dose('4', 'b', offline => true)$$, 'one given without a connection is kept');
select is((select count(*) from doses where slot_day = '2026-12-22'), 2::bigint, 'beside the first');
select is_empty($$select pg_temp.dose('5', 'b', schedule => null)$$, 'a dose that was not planned');
select is_empty($$select pg_temp.dose('6', 'b', schedule => null)$$, 'can be given again');
select throws_ok($$select pg_temp.dose('7', 'b', medicine => '2')$$, '23503', null, 'a schedule belongs to its medicine');
select throws_ok($$select pg_temp.dose('7', 'c', schedule => null)$$, 'P0001', null, 'a stranger gave nothing');

select is_empty($$select pg_temp.dose('3', 'a', is_new => false, status => 'skipped', day => '2026-12-30')$$, 'a dose is corrected');
select results_eq($$select status, slot_day, given_by from doses where id = '40000000-0000-0000-0000-000000000003'$$,
  $$values ('skipped', '2026-12-23'::date, '00000000-0000-0000-0000-00000000000a'::uuid)$$, 'but stays the same planned one');
select delete_dose('40000000-0000-0000-0000-000000000003');
select throws_ok($$select pg_temp.dose('3', 'a', is_new => false)$$, 'P0002', null, 'a deleted one stays deleted');
select is_empty($$select pg_temp.dose('8', 'a', day => '2026-12-23')$$, 'and can be logged anew');
select throws_ok('update doses set dose = ''2''', '42501', null, 'nobody goes around the function');

select throws_ok($$select change_schedule('60000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000002', '2 tablets', 'days', 1, '{09:00}', '2026-12-23', null)$$,
  'P0001', null, 'a new schedule cannot begin on a day with a dose');
select lives_ok($$select change_schedule('60000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000002', '2 tablets', 'days', 1, '{09:00}', '2026-12-24', null)$$, 'but on the day after');
select lives_ok($$select change_schedule('60000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000002', '2 tablets', 'days', 1, '{09:00}', '2026-12-24', null)$$, 'which is harmless to repeat');
select results_eq('select dose, ends_on from med_schedules order by starts_on',
  $$values ('1 tablet', '2026-12-23'::date), ('2 tablets', null)$$, 'the old one ends the day before');
select lives_ok($$select change_schedule('60000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000003', '3 tablets', 'weeks', 12, '{09:00}', '2026-12-24', '2027-12-24')$$, 'one that did not begin yet');
select is((select ends_on from med_schedules where id = '60000000-0000-0000-0000-000000000002'), '2026-12-23', 'never does');

select pg_temp.sign_in('c');
select is_empty('select * from medicines', 'an outsider sees no medicines');
select is_empty('select * from med_schedules', 'or schedules');
select is_empty('select * from doses', 'or doses');
select throws_ok($$select pg_temp.dose('9', 'c')$$, 'P0001', null, 'cannot log there');
select throws_ok($$select pg_temp.dose('9', 'c', home => '2')$$, '23503', null, 'or read a dose by asking from the own household');
select throws_ok($$select change_schedule('60000000-0000-0000-0000-000000000003', gen_random_uuid(), '1', 'days', 1, '{09:00}', '2027-01-01', null)$$, 'P0002', null, 'or change a schedule');
select delete_dose('40000000-0000-0000-0000-000000000001');
select pg_temp.sign_in('a');
select is((select deleted_at from doses where id = '40000000-0000-0000-0000-000000000001'), null, 'or delete a dose');

reset role;
set local role anon;
select throws_ok('select * from medicines', '42501', null, 'signed out, there are no medicines');
select throws_ok('select * from doses', '42501', null, 'or doses');
select throws_ok($$select delete_dose(gen_random_uuid())$$, '42501', null, 'or deleting');

select * from finish();
rollback;
