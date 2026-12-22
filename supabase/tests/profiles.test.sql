begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com');

create function pg_temp.sign_in(id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.sign_in('00000000-0000-0000-0000-00000000000a');
select is(save_profile('ab', 'Ana'), 'bad-username', 'a username needs 3 letters');
select is(save_profile('ana!', 'Ana'), 'bad-username', 'a username has no other signs');
select is(save_profile(null, 'Ana'), 'bad-username', 'a username is required');
select is(save_profile('ana', '   '), 'bad-name', 'a name is required');
select is(save_profile('ana', repeat('a', 41)), 'bad-name', 'a name has a limit');
select is(save_profile(' Ana ', ' Ana K '), 'ok', 'a good profile is saved');
select results_eq('select username, display_name from profiles', $$values ('ana', 'Ana K')$$, 'it is trimmed and lowercase');

select pg_temp.sign_in('00000000-0000-0000-0000-00000000000b');
select is_empty('select * from profiles', 'nobody sees the profile of another person');
select is(save_profile('ANA', 'Ben'), 'taken', 'a username belongs to one person');
select is(save_profile('ben', 'Ben'), 'ok', 'a second person has their own');
select is(save_profile('ana', 'Ben'), 'taken', 'a change cannot take it either');
select results_eq('select username from profiles', $$values ('ben')$$, 'and keeps the old one');
select is(save_profile('ben.2', 'Benny'), 'ok', 'a username can be changed');
select throws_ok($$update profiles set username = 'x'$$, '42501', null, 'nobody writes to the table directly');
select throws_ok($$insert into profiles values (gen_random_uuid(), 'eve', 'Eve')$$, '42501', null, 'or adds to it');

reset role;
set local role anon;
select throws_ok('select * from profiles', '42501', null, 'signed out, there is nothing to read');
select throws_ok($$select save_profile('eve', 'Eve')$$, '42501', null, 'or to save');

select * from finish();
rollback;
