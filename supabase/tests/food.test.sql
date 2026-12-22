begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

create function pg_temp.sign_in(id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000000000' || id, 'role', 'authenticated')::text, true);
$$;
-- Far in the future, as a pack only counts what is fed after it.
create function pg_temp.feed(id text, is_new boolean, home text, pet text, food text, amount integer default 100,
  who text default null, meal text default null, at text default '2100-12-01 08:00+01')
returns void language sql as $$
  select public.save_feeding(('40000000-0000-0000-0000-00000000000' || id)::uuid, ('10000000-0000-0000-0000-00000000000' || home)::uuid,
    is_new, ('20000000-0000-0000-0000-00000000000' || pet)::uuid, ('50000000-0000-0000-0000-00000000000' || food)::uuid, amount,
    at::timestamptz, ('00000000-0000-0000-0000-00000000000' || who)::uuid,
    ('60000000-0000-0000-0000-00000000000' || meal)::uuid, case when meal is not null then '2100-12-01'::date end);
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
select lives_ok($$insert into foods (id, household_id, name) values
  ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Kibble')$$, 'a member adds a food');
select is((select left_grams from food_list), null, 'nobody knows how much there is');
select lives_ok($$insert into food_stock (id, household_id, food_id, kind, grams) values
  (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'pack', 2000)$$, 'a pack is bought');
select is((select left_grams from food_list), 2000, 'and all of it is there');
select lives_ok($$insert into feeding_plans (id, household_id, pet_id, food_id, at, grams) values
  ('60000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
   '50000000-0000-0000-0000-000000000001', '08:00', 100)$$, 'a dog gets a meal every day');

select lives_ok($$select pg_temp.feed('1', true, '1', '1', '1', 100, 'a', '1')$$, 'it is fed as planned');
select lives_ok($$select pg_temp.feed('2', true, '1', '2', '1', 150, 'a')$$, 'and so is the other dog, from the same pack');
select is((select left_grams from food_list), 1750, 'which lowers the stock by both');
select lives_ok($$select pg_temp.feed('1', true, '1', '1', '1', 999, 'a', '1')$$, 'sending it twice is harmless');
select is((select left_grams from food_list), 1750, 'and counts once');
select lives_ok($$select pg_temp.feed('1', false, '1', '1', '1', 80, 'b', '1')$$, 'the grams can be changed');
select is((select left_grams from food_list), 1770, 'with the stock');
select lives_ok($$select delete_feeding('40000000-0000-0000-0000-000000000002')$$, 'one that did not happen is deleted');
select is((select left_grams from food_list), 1920, 'and gives the food back');
select throws_ok($$select pg_temp.feed('2', false, '1', '2', '1')$$, 'P0002', null, 'and stays deleted');
select throws_ok($$select pg_temp.feed('3', true, '1', '3', '1')$$, '23503', null, 'a pet of another household is refused');
select throws_ok($$select pg_temp.feed('3', true, '1', '1', '1', 0)$$, '23514', null, 'so is nothing');
select throws_ok($$select pg_temp.feed('3', true, '1', '1', '1', 100, 'c')$$, 'P0001', null, 'or a stranger who fed it');
select throws_ok('update feedings set grams = 1', '42501', null, 'nobody goes around the function');

-- Counted a day later than the pack. In one transaction every moment is the same.
reset role;
insert into food_stock (id, household_id, food_id, kind, grams, created_at) values
  (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'count', 500, '2100-12-01 12:00+01'),
  (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'pack', 1000, '2100-12-02 12:00+01');
set local role authenticated;
select is((select left_grams from food_list), 1500, 'a count starts again from there, and later packs add to it');
select pg_temp.feed('4', true, '1', '1', '1', 200, 'a', null, '2100-12-01 18:00+01');
select is((select left_grams from food_list), 1300, 'and only what was fed later counts');

select pg_temp.sign_in('c');
select is_empty('select * from food_list', 'an outsider sees no food');
select is_empty('select * from food_stock', 'or stock');
select is_empty('select * from feeding_plans', 'or plans');
select is_empty('select * from feedings', 'or meals');
select throws_ok($$select pg_temp.feed('5', true, '1', '1', '1')$$, 'P0001', null, 'cannot feed there');
select throws_ok($$insert into food_stock (id, household_id, food_id, kind, grams) values
  (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'count', 0)$$, '42501', null, 'or change the stock');
select delete_feeding('40000000-0000-0000-0000-000000000001');
select pg_temp.sign_in('b');
select is((select deleted_at from feedings where id = '40000000-0000-0000-0000-000000000001'), null, 'or delete a meal');

reset role;
set local role anon;
select throws_ok('select * from food_list', '42501', null, 'signed out, there is no food');
select throws_ok($$select delete_feeding(gen_random_uuid())$$, '42501', null, 'or deleting');

select * from finish();
rollback;
