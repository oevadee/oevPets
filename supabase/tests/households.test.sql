begin;
create extension if not exists pgtap with schema extensions;
select plan(44);

create function pg_temp.sign_in(id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000000000' || id, 'role', 'authenticated')::text, true);
$$;
-- Codes are kept here between the people, as nobody can read them from the database.
create temp table notes (what text primary key, code text);
grant all on notes to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'eve@example.com');

set local role authenticated;
select pg_temp.sign_in('a'); do $$ begin perform save_profile('ana.test', 'Ana'); end $$; -- Not a select: it would print ok, like a test.
select pg_temp.sign_in('b'); do $$ begin perform save_profile('ben.test', 'Ben'); end $$; -- Not a select: it would print ok, like a test.
select pg_temp.sign_in('c'); do $$ begin perform save_profile('eve.test', 'Eve'); end $$; -- Not a select: it would print ok, like a test.

-- Ana makes a household with a dog. Eve has her own.
select pg_temp.sign_in('a');
select lives_ok($$select create_household('10000000-0000-0000-0000-000000000001', ' Home ', 'Europe/Warsaw')$$, 'anybody can make a household');
select lives_ok($$select create_household('10000000-0000-0000-0000-000000000001', 'Home', 'Europe/Warsaw')$$, 'sending it twice is harmless');
select results_eq('select name, role from households join household_members on household_id = id', $$values ('Home', 'owner')$$, 'and owns it');
select throws_ok($$select create_household(gen_random_uuid(), 'Home', 'Mars/Base')$$, '22023', null, 'the time zone must exist');
select lives_ok($$insert into pets (id, household_id, species, name) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'dog', 'Rex')$$, 'a member adds a pet');
select lives_ok($$insert into pet_measurements (household_id, pet_id, kind, value, measured_on) values
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'weight', 12500, '2026-12-01')$$, 'and its weight');
select lives_ok($$insert into storage.objects (bucket_id, name) values
  ('pet-photos', '10000000-0000-0000-0000-000000000001/20000000-0000-0000-0000-000000000001/a.jpg')$$, 'and a photo');
insert into notes select 'first', code from create_invite('10000000-0000-0000-0000-000000000001');
insert into notes select 'second', code from create_invite('10000000-0000-0000-0000-000000000001');
insert into notes select 'old', code from create_invite('10000000-0000-0000-0000-000000000001');
select matches((select code from notes where what = 'first'), '^[A-HJ-NP-Z2-9]{8}$', 'a code has 8 clear signs');

-- An outsider sees and changes nothing.
select pg_temp.sign_in('c');
select create_household('10000000-0000-0000-0000-000000000002', 'Eve', 'Europe/Warsaw');
insert into pets (id, household_id, species, name) values
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'cat', 'Tom');
select results_eq('select name from households', $$values ('Eve')$$, 'an outsider sees no other household');
select is((select count(*) from household_members), 1::bigint, 'or who is in it');
select results_eq('select username from profiles', $$values ('eve.test')$$, 'or their profiles');
select results_eq('select name from pets', $$values ('Tom')$$, 'or their pets');
select is_empty('select * from pet_measurements', 'or their measurements');
select is_empty($$select * from storage.objects where bucket_id = 'pet-photos'$$, 'or their photos');
select throws_ok('select * from household_invites', '42501', null, 'or any invite');
select throws_ok($$insert into pets (household_id, species, name) values ('10000000-0000-0000-0000-000000000001', 'dog', 'X')$$, '42501', null, 'cannot add a pet there');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('pet-photos', '10000000-0000-0000-0000-000000000001/x/a.jpg')$$, '42501', null, 'or a photo');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('pet-photos', 'a.jpg')$$, '42501', null, 'or a photo outside every household');
select is_empty($$update pets set name = 'X' where id = '20000000-0000-0000-0000-000000000001' returning id$$, 'cannot rename a pet there');
select throws_ok($$insert into pet_measurements (household_id, pet_id, kind, value, measured_on) values
  ('10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'weight', 1, '2026-12-01')$$, '23503', null, 'cannot measure a pet of another household as if it were theirs');
select throws_ok($$update pets set household_id = '10000000-0000-0000-0000-000000000001'$$, '42501', null, 'cannot move a pet');
select throws_ok($$update pets set photo_path = '10000000-0000-0000-0000-000000000001/20000000-0000-0000-0000-000000000001/a.jpg'$$, '23514', null, 'cannot point at the photo of another pet');
select throws_ok($$select create_invite('10000000-0000-0000-0000-000000000001')$$, '42501', null, 'cannot make an invite');
select throws_ok($$select remove_from_household('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a')$$, '42501', null, 'cannot remove anybody');
select throws_ok($$insert into household_members (household_id, user_id) values ('10000000-0000-0000-0000-000000000001', auth.uid())$$, '42501', null, 'cannot add themselves');
select is(join_household('AAAAAAAA'), 'bad-code', 'cannot guess a code');

reset role;
update household_invites set expires_at = now() - interval '1 minute' where code = (select code from notes where what = 'old');
set local role authenticated;

-- Ben joins with a code.
select pg_temp.sign_in('b');
select is(join_household((select code from notes where what = 'old')), 'bad-code', 'an old code does not work');
select is(join_household((select lower(substr(code, 1, 4)) || '-' || substr(code, 5) from notes where what = 'first')), 'ok', 'a code works however it is typed');
select results_eq('select name from pets', $$values ('Rex')$$, 'and shows the same pets');
select is((select count(*) from storage.objects where bucket_id = 'pet-photos'), 1::bigint, 'with their photos');
select set_eq('select username from profiles', $$values ('ana.test'), ('ben.test')$$, 'and who else is there');
select results_eq($$update pets set name = 'Rexy' returning name$$, $$values ('Rexy')$$, 'a member can change a pet');
select throws_ok('delete from pets', '42501', null, 'but not delete it with its history');
select throws_ok($$select create_invite('10000000-0000-0000-0000-000000000001')$$, '42501', null, 'only an owner invites');
select throws_ok($$select remove_from_household('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a')$$, '42501', null, 'only an owner removes others');
select is(join_household((select code from notes where what = 'second')), 'already', 'joining again uses up no code');

select pg_temp.sign_in('c');
select is(join_household((select code from notes where what = 'first')), 'bad-code', 'a code works once');

select pg_temp.sign_in('a');
select is(remove_from_household('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a'), 'last-owner', 'the last owner cannot leave');
select is(remove_from_household('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b'), 'ok', 'an owner removes a member');
select pg_temp.sign_in('b');
select is_empty('select * from pets', 'who then sees nothing');
select results_eq('select username from profiles', $$values ('ben.test')$$, 'and nobody');

reset role;
set local role anon;
select throws_ok('select * from pets', '42501', null, 'signed out, there are no pets');
select throws_ok('select * from households', '42501', null, 'or households');
select throws_ok($$select join_household('AAAAAAAA')$$, '42501', null, 'or joining');

select * from finish();
rollback;
