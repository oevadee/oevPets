-- Ran on the live database after fit_check. The repo's fit_check already holds the result, so this repeats it.
drop function public.my_shared_days();
create function public.my_shared_days() returns table (date date, post_id uuid, photo_path text)
language sql stable security definer
set search_path = ''
as $$
  select p.date, p.id, p.photo_path from public.posts p where p.user_id = auth.uid() order by p.date desc limit 400;
$$;
revoke execute on function public.my_shared_days() from public, anon;
grant execute on function public.my_shared_days() to authenticated;
