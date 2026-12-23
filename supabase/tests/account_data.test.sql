begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

create function pg_temp.sign_in(id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000000000' || id, 'role', 'authenticated')::text, true);
$$;
create temp table notes (what text primary key, code text);
grant all on notes to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'cleo@example.com'),
  ('00000000-0000-0000-0000-00000000000d', 'eve@example.com');

set local role authenticated;
select pg_temp.sign_in('a'); do $$ begin perform save_profile('ana.test', 'Ana'); end $$;
select pg_temp.sign_in('b'); do $$ begin perform save_profile('ben.test', 'Ben'); end $$;
select pg_temp.sign_in('c'); do $$ begin perform save_profile('cleo.test', 'Cleo'); end $$;
select pg_temp.sign_in('d'); do $$ begin perform save_profile('eve.test', 'Eve'); end $$;

-- Ana lives alone in one household, and shares another with Ben and Cleo.
select pg_temp.sign_in('a');
do $$ begin
  perform create_household('10000000-0000-0000-0000-000000000001', 'Alone', 'Europe/Warsaw');
  perform create_household('10000000-0000-0000-0000-000000000002', 'Shared', 'Europe/Warsaw');
end $$;
insert into notes select 'ben', code from create_invite('10000000-0000-0000-0000-000000000002');
insert into notes select 'cleo', code from create_invite('10000000-0000-0000-0000-000000000002');
insert into pets (id, household_id, species, name) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'dog', 'Rex'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'cat', 'Tom');
-- One of everything, as each kind of row could stand in the way of deleting the others.
insert into pet_measurements (household_id, pet_id, kind, value, measured_on) values
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'weight', 12500, '2026-12-01');
insert into foods (id, household_id, name) values ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Kibble');
insert into food_stock (id, household_id, food_id, kind, grams) values
  (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'pack', 5000);
insert into feeding_plans (id, household_id, pet_id, food_id, at, grams) values
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
   '30000000-0000-0000-0000-000000000001', '08:00', 100);
insert into medicines (id, household_id, pet_id, name) values
  ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Drops');
insert into med_schedules (id, household_id, medicine_id, dose, repeat, times, starts_on) values
  ('60000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001',
   '1 drop', 'days', '{08:00}', '2026-12-01');
do $$ begin
  perform save_feeding(gen_random_uuid(), '10000000-0000-0000-0000-000000000001', true, '20000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000001', 100, now(), auth.uid(), '40000000-0000-0000-0000-000000000001', '2026-12-02');
  perform save_dose(gen_random_uuid(), '10000000-0000-0000-0000-000000000001', true, false, '50000000-0000-0000-0000-000000000001',
    '60000000-0000-0000-0000-000000000001', '2026-12-02', '08:00', '1 drop', 'given', now(), auth.uid());
  perform save_walk(gen_random_uuid(), '10000000-0000-0000-0000-000000000001', true, now() - interval '1 hour', now(), null, '', auth.uid(),
    '[{"pet_id": "20000000-0000-0000-0000-000000000001"}]');
  perform save_item('70000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', true, 'toy', null, 'Ball', '', '', true,
    30, null, '{20000000-0000-0000-0000-000000000001}');
  perform save_wash(gen_random_uuid(), '10000000-0000-0000-0000-000000000001', current_date, auth.uid(), '{70000000-0000-0000-0000-000000000001}');
  -- And one walk with Tom, whom the others keep.
  perform save_walk('80000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', true, now() - interval '1 hour', now(), null,
    '', auth.uid(), '[{"pet_id": "20000000-0000-0000-0000-000000000002"}]');
end $$;
insert into fit_checks (id, household_id, item_id, pet_id, checked_on, result) values
  (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-000000000001', current_date, 'good');

select pg_temp.sign_in('b'); do $$ begin perform join_household((select code from notes where what = 'ben')); end $$;
select pg_temp.sign_in('c'); do $$ begin perform join_household((select code from notes where what = 'cleo')); end $$;
select pg_temp.sign_in('a');
insert into shown_pets (household_id, pet_id) values ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001');
do $$ begin
  perform request_friend('ben.test');
  -- A post with a heart and a comment of her own.
  perform share_post('90000000-0000-0000-0000-000000000001', '', false, (select id from walks where household_id = '10000000-0000-0000-0000-000000000001'));
  perform set_heart('90000000-0000-0000-0000-000000000001', true);
  perform add_comment(gen_random_uuid(), '90000000-0000-0000-0000-000000000001', 'Good dog');
  perform block_person('00000000-0000-0000-0000-00000000000d');
end $$;
reset role;
insert into reports (reporter, author, post_id, reason, body) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d', gen_random_uuid(), 'spam', 'Buy this');
update household_members set joined_at = now() - interval '1 day' where user_id = '00000000-0000-0000-0000-00000000000c';

-- The export.
create temp table exported as select null::jsonb as data limit 0;
grant all on exported to authenticated;
set local role authenticated;
select pg_temp.sign_in('a');
insert into exported select export_data();
select set_eq(
  'select jsonb_object_keys(data) from exported',
  $$select tablename::text from pg_tables where schemaname = 'public' and tablename <> 'household_invites'$$,
  'an export has every table, except the invites that nobody can read'
);
select is_empty($$select key from exported, jsonb_each(data) where jsonb_array_length(value) = 0$$, 'and what is in them');
select is((select jsonb_array_length(data -> 'pets') from exported), 2, 'from each household');
select pg_temp.sign_in('b');
select is((select export_data() #>> '{pets,0,name}'), 'Tom', 'a member gets what they share');
select is(jsonb_array_length(export_data() -> 'pets'), 1, 'and nothing else');
select pg_temp.sign_in('d');
select is(export_data() -> 'pets', '[]'::jsonb, 'an outsider gets no pets');
select is(jsonb_array_length(export_data() -> 'profiles'), 1, 'and only their own profile');

-- Ana leaves for good.
select pg_temp.sign_in('a');
select lives_ok('select delete_account()', 'somebody deletes their account');
select lives_ok('select delete_account()', 'sending it twice is harmless');
reset role;
select is_empty($$select 1 from auth.users where email = 'ana@example.com'$$, 'the login is gone');
select is_empty($$select 1 from profiles where username = 'ana.test'$$, 'and the profile');
select is_empty($$select 1 from households where name = 'Alone'$$, 'and the household of only them');
select is_empty($$select 1 from pets where name = 'Rex'$$, 'with its pets');
select is_empty($$select 1 from doses where household_id = '10000000-0000-0000-0000-000000000001'$$, 'and their doses');
select isnt_empty($$select 1 from pets where name = 'Tom'$$, 'a shared household keeps its pets');
select results_eq($$select walker_id from walks$$, $$values (null::uuid)$$, 'and the walk, without the name');
select results_eq(
  $$select username, role from household_members join profiles using (user_id) order by username$$,
  $$values ('ben.test', 'member'), ('cleo.test', 'owner')$$,
  'whoever was there longest becomes the owner'
);

-- With another owner, nobody else becomes one.
set local role authenticated;
select pg_temp.sign_in('b');
select lives_ok('select delete_account()', 'a member deletes their account');
select pg_temp.sign_in('c');
select results_eq($$select role from household_members$$, $$values ('owner')$$, 'the owner stays the owner');
select isnt_empty('select 1 from walks', 'and keeps everything');
select isnt_empty($$select 1 from profiles where username = 'cleo.test'$$, 'also their own profile');

reset role;
select isnt_empty($$select 1 from auth.users where email = 'eve@example.com'$$, 'nobody else lost their account');
set local role anon;
select throws_ok('select export_data()', '42501', null, 'signed out, there is nothing to export');
select throws_ok('select delete_account()', '42501', null, 'or to delete');

select * from finish();
rollback;
