begin;
create extension if not exists pgtap with schema extensions;
select plan(50);

create function pg_temp.sign_in(id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000000000' || id, 'role', 'authenticated')::text, true);
$$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'cleo@example.com'),
  ('00000000-0000-0000-0000-00000000000d', 'eve@example.com');

set local role authenticated;
select pg_temp.sign_in('a'); do $$ begin perform save_profile('ana.test', 'Ana'); end $$;
select pg_temp.sign_in('b'); do $$ begin perform save_profile('ben.test', 'Ben'); end $$;
select pg_temp.sign_in('c'); do $$ begin perform save_profile('cleo.test', 'Cleo'); end $$;

-- Ana has two pets, and shows one of them.
select pg_temp.sign_in('a');
do $$ begin perform create_household('10000000-0000-0000-0000-000000000001', 'Home', 'Europe/Warsaw'); end $$;
insert into pets (id, household_id, species, name, breed, allergies, photo_path) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'dog', 'Rex', 'Beagle', 'Chicken',
   '10000000-0000-0000-0000-000000000001/20000000-0000-0000-0000-000000000001/new.jpg'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'cat', 'Tom', '', '',
   '10000000-0000-0000-0000-000000000001/20000000-0000-0000-0000-000000000002/tom.jpg');
insert into storage.objects (bucket_id, name) values
  ('pet-photos', '10000000-0000-0000-0000-000000000001/20000000-0000-0000-0000-000000000001/new.jpg'),
  ('pet-photos', '10000000-0000-0000-0000-000000000001/20000000-0000-0000-0000-000000000001/old.jpg'),
  ('pet-photos', '10000000-0000-0000-0000-000000000001/20000000-0000-0000-0000-000000000002/tom.jpg');
insert into medicines (id, household_id, pet_id, name) values
  ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Drops');
insert into foods (id, household_id, name) values ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Kibble');
do $$ begin perform save_walk(gen_random_uuid(), '10000000-0000-0000-0000-000000000001', true, now() - interval '1 hour', now(), null, '',
  auth.uid(), '[{"pet_id": "20000000-0000-0000-0000-000000000001"}]'); end $$;
select lives_ok($$insert into shown_pets (household_id, pet_id) values
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001')$$, 'a member shows a pet');

-- Asking.
select is(request_friend('nobody.test'), 'unknown', 'there is nobody with that name');
select is(request_friend('ben'), 'unknown', 'a part of a name finds nobody');
select is(request_friend('ana.test'), 'unknown', 'nobody is their own friend');
select is(request_friend(' Ben.Test '), 'sent', 'Ana asks Ben, however it is typed');
select is(request_friend('ben.test'), 'sent', 'asking twice is harmless');
select results_eq('select username, state from my_friends()', $$values ('ben.test', 'sent')$$, 'it waits');
select is(accept_friend('00000000-0000-0000-0000-00000000000b'), 'gone', 'Ana cannot accept for Ben');

select pg_temp.sign_in('b');
select is_empty('select * from friend_pets()', 'a request alone shows no pets');
select is_empty($$select 1 from storage.objects where bucket_id = 'pet-photos'$$, 'or photos');
select is_empty('select * from profiles where username = ''ana.test''', 'or the profile');
select results_eq('select username, state from my_friends()', $$values ('ana.test', 'received')$$, 'Ben has a request');
select is(accept_friend('00000000-0000-0000-0000-00000000000a'), 'friend', 'and accepts it');
select is(accept_friend('00000000-0000-0000-0000-00000000000a'), 'friend', 'also twice');

-- What a friend sees, and what not.
select results_eq(
  'select friend_id, name, species, breed from friend_pets()',
  $$values ('00000000-0000-0000-0000-00000000000a'::uuid, 'Rex', 'dog', 'Beagle')$$,
  'a friend sees the pet that is shown, and not the other'
);
select results_eq(
  $$select name from storage.objects where bucket_id = 'pet-photos'$$,
  $$values ('10000000-0000-0000-0000-000000000001/20000000-0000-0000-0000-000000000001/new.jpg')$$,
  'and the photo that it has now'
);
select is_empty('select * from pets', 'a friend cannot read the pet itself, with its allergies');
select is_empty('select * from medicines', 'or its medicines');
select is_empty('select * from foods', 'or its food');
select is_empty('select * from walks', 'or its walks');
select is_empty('select * from households', 'or the household');
select is_empty('select * from household_members', 'or who is in it');
select is_empty('select * from shown_pets', 'or what else is shown');
select throws_ok($$insert into shown_pets (household_id, pet_id) values
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002')$$, '42501', null, 'a friend cannot show it to others');
select throws_ok($$insert into storage.objects (bucket_id, name) values
  ('pet-photos', '10000000-0000-0000-0000-000000000001/20000000-0000-0000-0000-000000000001/x.jpg')$$, '42501', null, 'or add a photo');

-- Somebody else sees nothing of it.
select pg_temp.sign_in('c');
select is_empty('select * from friendships', 'an outsider does not see who is friends');
select is_empty('select * from friend_pets()', 'or the pets');
select is_empty($$select 1 from storage.objects where bucket_id = 'pet-photos'$$, 'or the photos');
select throws_ok($$insert into friendships (requester, addressee, accepted_at) values
  ('00000000-0000-0000-0000-00000000000a', auth.uid(), now())$$, '42501', null, 'and cannot make friends without asking');
select throws_ok($$update friendships set accepted_at = now()$$, '42501', null, 'or accept without the function');

-- Hiding a pet, or removing it, takes it away.
select pg_temp.sign_in('a');
select lives_ok('delete from shown_pets', 'Ana hides the pet');
select pg_temp.sign_in('b');
select is_empty('select * from friend_pets()', 'and Ben no longer sees it');
select is_empty($$select 1 from storage.objects where bucket_id = 'pet-photos'$$, 'or its photo');
select pg_temp.sign_in('a');
insert into shown_pets (household_id, pet_id) values ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001');

-- When both ask, they are friends.
select is(request_friend('cleo.test'), 'sent', 'Ana asks Cleo');
select pg_temp.sign_in('c');
select is(request_friend('ana.test'), 'friend', 'Cleo asks Ana, which accepts');
select isnt_empty('select * from friend_pets()', 'and sees the pet');

-- Blocking.
select pg_temp.sign_in('a');
select lives_ok($$select block_person('00000000-0000-0000-0000-00000000000b')$$, 'Ana blocks Ben');
select set_eq('select username, state from my_friends()', $$values ('ben.test', 'blocked'), ('cleo.test', 'friend')$$, 'which ends the friendship');
select is(request_friend('ben.test'), 'blocked', 'Ana has to unblock Ben first');
select pg_temp.sign_in('b');
select is_empty('select * from my_friends()', 'Ben sees nothing of it');
select is_empty('select * from friend_pets()', 'also no pets');
select is_empty('select * from blocks', 'and not that Ana did it');
select is(request_friend('ana.test'), 'unknown', 'and cannot find Ana');
select pg_temp.sign_in('a');
select lives_ok($$select unblock_person('00000000-0000-0000-0000-00000000000b')$$, 'Ana unblocks Ben');
select pg_temp.sign_in('b');
select is(request_friend('ana.test'), 'sent', 'who can ask again');
select pg_temp.sign_in('a');
select lives_ok($$select remove_friend('00000000-0000-0000-0000-00000000000b')$$, 'Ana declines');
select results_eq('select username from my_friends()', $$values ('cleo.test')$$, 'which leaves only Cleo');

-- Leaving a household ends what was shown from it.
reset role;
insert into household_members (household_id, user_id) values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b');
set local role authenticated;
select pg_temp.sign_in('b');
insert into shown_pets (household_id, pet_id) values ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002');
do $$ begin perform remove_from_household('10000000-0000-0000-0000-000000000001', auth.uid()); end $$;
select is_empty('select * from shown_pets', 'leaving a household hides its pets');

-- Without a profile there is nobody to be friends with.
select pg_temp.sign_in('d');
select is(request_friend('ana.test'), 'unknown', 'somebody without a username cannot ask');
reset role;
set local role anon;
select throws_ok('select * from my_friends()', '42501', null, 'signed out, there are no friends');

select * from finish();
rollback;
