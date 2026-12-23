begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create function pg_temp.sign_in(id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000000000' || id, 'role', 'authenticated')::text, true);
$$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'cleo@example.com'),
  ('00000000-0000-0000-0000-00000000000d', 'eve@example.com');
insert into profiles (user_id, username, display_name) values
  ('00000000-0000-0000-0000-00000000000a', 'ana.test', 'Ana'),
  ('00000000-0000-0000-0000-00000000000b', 'ben.test', 'Ben'),
  ('00000000-0000-0000-0000-00000000000c', 'cleo.test', 'Cleo'),
  ('00000000-0000-0000-0000-00000000000d', 'eve.test', 'Eve');
-- Ben and Cleo are friends of Ana, but not of each other. Eve knows nobody.
insert into friendships (requester, addressee, accepted_at) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', now()),
  ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', now());

set local role authenticated;
select pg_temp.sign_in('a');
do $$ begin perform create_household('10000000-0000-0000-0000-000000000001', 'Home', 'Europe/Warsaw'); end $$;
insert into pets (id, household_id, species, name) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'dog', 'Rex'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'dog', 'Ada');
do $$ begin
  -- Past midnight in Warsaw, still the day before in UTC.
  perform save_walk('80000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', true, '2026-12-01 23:30Z', '2026-12-02 00:15Z',
    2500, 'Private note', auth.uid(), '[{"pet_id": "20000000-0000-0000-0000-000000000001", "poop": true}, {"pet_id": "20000000-0000-0000-0000-000000000002"}]');
  perform save_walk('80000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', true, '2026-12-03 08:00Z', '2026-12-03 08:20Z',
    null, '', auth.uid(), '[{"pet_id": "20000000-0000-0000-0000-000000000001"}]');
end $$;

-- Sharing.
select lives_ok($$insert into storage.objects (bucket_id, name) values
  ('posts', '00000000-0000-0000-0000-00000000000a/90000000-0000-0000-0000-000000000002.jpg'),
  ('posts', '00000000-0000-0000-0000-00000000000a/not-shared.jpg')$$, 'Ana adds photos in her folder');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('posts', '00000000-0000-0000-0000-00000000000b/x.jpg')$$,
  '42501', null, 'but not in that of somebody else');
select lives_ok($$select share_post('90000000-0000-0000-0000-000000000001', ' Snow! ', false, '80000000-0000-0000-0000-000000000001')$$, 'she shares a walk');
select lives_ok($$select share_post('90000000-0000-0000-0000-000000000001', 'Snow!', false, '80000000-0000-0000-0000-000000000001')$$, 'twice is harmless');
select lives_ok($$select share_post('90000000-0000-0000-0000-000000000009', 'Snow!', false, '80000000-0000-0000-0000-000000000001')$$, 'also as another post');
select lives_ok($$select share_post('90000000-0000-0000-0000-000000000002', '', true)$$, 'and a photo');
select is((select count(*) from posts), 2::bigint, 'that makes two posts');
select throws_ok($$select share_post(gen_random_uuid(), 'Only words', false)$$, '23514', null, 'words alone are no post');
select throws_ok($$select share_post(gen_random_uuid(), repeat('x', 501), true)$$, '23514', null, 'and not a whole book');
select throws_ok($$select share_post(gen_random_uuid(), '', false, gen_random_uuid())$$, 'P0002', null, 'a walk has to be there');
select throws_ok($$insert into posts (id, user_id, photo_path) values (gen_random_uuid(), auth.uid(), 'x')$$, '42501', null, 'there is no other way to post');

-- What a friend sees.
select pg_temp.sign_in('b');
select results_eq(
  $$select display_name, body, walk_day, walk_minutes, walk_distance_m, pet_names from feed() where walk_day is not null$$,
  $$values ('Ana', 'Snow!', '2026-12-02'::date, 45, 2500, '{Ada,Rex}'::text[])$$,
  'a friend sees the walk, on the day it was where the pets live'
);
select is((select count(*) from feed()), 2::bigint, 'and the photo, but not the walk that is not shared');
select ok((select row_to_json(f)::text from feed() f where walk_day is not null) !~ '80000000|10000000|Private|23:30', 'and nothing about the household, the note or the time');
select results_eq($$select name from storage.objects where bucket_id = 'posts'$$,
  $$values ('00000000-0000-0000-0000-00000000000a/90000000-0000-0000-0000-000000000002.jpg')$$, 'only the photo that was shared');
select is_empty('select * from walks', 'no walks');
select is_empty('select * from pets', 'no pets');
select is_empty('select * from posts', 'and no tables of posts');
select throws_ok($$select share_post(gen_random_uuid(), '', false, '80000000-0000-0000-0000-000000000002')$$, 'P0002', null, 'a friend cannot share her walk');
select lives_ok($$select delete_post('90000000-0000-0000-0000-000000000001')$$, 'or delete her post');
select is((select count(*) from feed()), 2::bigint, 'it is still there');
set local storage.allow_delete_query = 'true';
select is_empty($$delete from storage.objects where bucket_id = 'posts' returning name$$, 'nor her photo');

-- Hearts and comments.
select lives_ok($$select set_heart('90000000-0000-0000-0000-000000000001', true)$$, 'a friend gives a heart');
select lives_ok($$select set_heart('90000000-0000-0000-0000-000000000001', true)$$, 'twice is one');
select lives_ok($$select add_comment('a0000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000001', ' Nice ')$$, 'and a comment');
select lives_ok($$select add_comment('a0000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000001', 'Nice')$$, 'sending it twice is harmless');
select throws_ok($$select add_comment(gen_random_uuid(), '90000000-0000-0000-0000-000000000001', '  ')$$, '23514', null, 'an empty one is none');
select results_eq($$select hearts, hearted, comments from feed() where walk_day is not null$$, $$values (1, true, 1)$$, 'the post counts them');
select pg_temp.sign_in('c');
select results_eq($$select hearts, hearted, comments from feed() where walk_day is not null$$, $$values (1, false, 1)$$, 'another friend sees the counts');
select results_eq($$select display_name, body from post_comments('90000000-0000-0000-0000-000000000001')$$, $$values ('Ben', 'Nice')$$, 'and who wrote what');
select lives_ok($$select add_comment('a0000000-0000-0000-0000-000000000002', '90000000-0000-0000-0000-000000000001', 'Rude')$$, 'and answers');
select lives_ok($$select delete_comment('a0000000-0000-0000-0000-000000000001')$$, 'but cannot delete the comment of somebody else');
select is((select count(*) from post_comments('90000000-0000-0000-0000-000000000001')), 2::bigint, 'both are there');
select is_empty('select * from hearts', 'nobody reads the table of hearts');
select is((select count(*) from comments), 1::bigint, 'and only their own comments');

-- Somebody else.
select pg_temp.sign_in('d');
select is_empty('select * from feed()', 'an outsider sees no posts');
select is_empty($$select * from post_comments('90000000-0000-0000-0000-000000000001')$$, 'or comments');
select is_empty($$select 1 from storage.objects where bucket_id = 'posts'$$, 'or photos');
select is_empty('select * from posts union all select * from posts', 'or rows');
select is_empty('select * from comments', 'of comments');
select is_empty('select * from reports', 'or reports');
select throws_ok($$select set_heart('90000000-0000-0000-0000-000000000001', true)$$, 'P0002', null, 'and gives no hearts');
select throws_ok($$select add_comment(gen_random_uuid(), '90000000-0000-0000-0000-000000000001', 'Hi')$$, 'P0002', null, 'or comments');
select lives_ok($$select report('90000000-0000-0000-0000-000000000001', null, 'spam')$$, 'a report of what they cannot see');
select is_empty('select * from reports', 'does nothing');

-- Reporting.
select pg_temp.sign_in('b');
select lives_ok($$select report('90000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'unkind')$$, 'Ben reports a comment');
select lives_ok($$select report('90000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'unkind')$$, 'twice is harmless');
select results_eq($$select body from post_comments('90000000-0000-0000-0000-000000000001')$$, $$values ('Nice')$$, 'and no longer sees it');
select is((select comments from feed() where walk_day is not null), 1, 'or counts it');
select throws_ok($$select report('90000000-0000-0000-0000-000000000002', null, 'boring')$$, '23514', null, 'a report needs a known reason');
select lives_ok($$select report('90000000-0000-0000-0000-000000000002', null, 'harmful')$$, 'Ben reports a photo');
select is((select count(*) from feed()), 1::bigint, 'the post is gone for him');
select is_empty($$select 1 from storage.objects where bucket_id = 'posts'$$, 'with its photo');
select pg_temp.sign_in('a');
select is((select count(*) from feed()), 2::bigint, 'Ana still has it');
select is_empty('select * from reports', 'and is not told');
select lives_ok($$select report('90000000-0000-0000-0000-000000000002', null, 'spam')$$, 'nobody reports themselves');
select is_empty('select * from reports', 'that does nothing');

-- Ana tidies up, and blocks.
select lives_ok($$select delete_comment('a0000000-0000-0000-0000-000000000002')$$, 'the owner of a post deletes any comment on it');
reset role;
select results_eq($$select body from reports where comment_id is not null$$, $$values ('Rude')$$, 'the report keeps the words');
set local role authenticated;
select pg_temp.sign_in('c');
do $$ begin perform add_comment('a0000000-0000-0000-0000-000000000003', '90000000-0000-0000-0000-000000000001', 'Sorry'); perform block_person('00000000-0000-0000-0000-00000000000b'); end $$;
select is_empty($$select 1 from post_comments('90000000-0000-0000-0000-000000000001') where display_name = 'Ben'$$, 'somebody blocked is not there on a shared friend''s post');
select pg_temp.sign_in('b');
select results_eq($$select body from post_comments('90000000-0000-0000-0000-000000000001')$$, $$values ('Nice')$$, 'the other way round neither');
select pg_temp.sign_in('a');
do $$ begin perform block_person('00000000-0000-0000-0000-00000000000b'); end $$;
select results_eq($$select hearts, comments from feed() where walk_day is not null$$, $$values (0, 1)$$, 'blocking takes away their heart and comment');
select pg_temp.sign_in('b');
select is_empty('select * from feed()', 'and they see no posts');
select pg_temp.sign_in('c');
do $$ begin perform remove_friend('00000000-0000-0000-0000-00000000000a'); end $$;
select is_empty('select * from feed()', 'neither does a former friend');

-- The household and its walks change, the post does not. Deleting it takes everything along.
select pg_temp.sign_in('a');
do $$ begin perform delete_walk('80000000-0000-0000-0000-000000000001'); end $$;
select is((select walk_minutes from feed() where walk_day is not null), 45, 'a post is a copy');
select lives_ok($$select delete_post('90000000-0000-0000-0000-000000000001')$$, 'Ana deletes her post');
reset role;
select is_empty($$select 1 from comments$$, 'with its comments');

-- Pages, and a limit.
insert into posts (id, user_id, photo_path, created_at)
  select gen_random_uuid(), '00000000-0000-0000-0000-00000000000a', 'p' || n, now() - n * interval '1 minute' from generate_series(1, 49) n;
set local role authenticated;
select is((select count(*) from feed()), 20::bigint, 'twenty at a time');
select is((select count(*) from feed(now() - interval '40 minutes')), 9::bigint, 'then the older ones');
select throws_ok($$select share_post(gen_random_uuid(), '', true)$$, 'P0001', null, 'fifty posts a day are enough');

reset role;
set local role anon;
select throws_ok('select * from feed()', '42501', null, 'signed out, there is no feed');
select throws_ok('select * from posts', '42501', null, 'and no table');

select * from finish();
rollback;
