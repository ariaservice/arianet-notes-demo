-- Public demo only: nothing anyone writes here is kept. Notes and images are deleted 10 minutes
-- after they are made, guest accounts after an hour. arianet/config.toml runs
-- demo_delete_old_notes() every minute (a SQL Cron job) and calls the demo-cleanup function every
-- minute, which uses the two lists below to delete the files through the Storage API (deleting a
-- storage.objects row with SQL would leave the file itself behind) and the guests through the
-- Auth admin API.
--
-- None of these functions may be called by visitors: execute is revoked from the API roles, and
-- only the service role (the demo-cleanup function) may read the two lists.

create function public.demo_delete_old_notes(max_age interval default interval '10 minutes')
  returns integer
  language sql
  set search_path = ''
as $$
  with gone as (
    delete from public.notes where created_at < pg_catalog.now() - max_age returning 1
  )
  select pg_catalog.count(*)::integer from gone;
$$;

comment on function public.demo_delete_old_notes(interval) is
  'Demo: deletes notes older than max_age; run every minute by the demo-notes-cleanup Cron job.';

-- The note-images files older than max_age, oldest first.
create function public.demo_expired_files(max_age interval default interval '10 minutes', max_rows integer default 500)
  returns table (name text)
  language sql
  stable
  security definer
  set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'note-images' and o.created_at < pg_catalog.now() - max_age
  order by o.created_at
  limit max_rows;
$$;

-- Guest (anonymous) accounts older than max_age, oldest first.
create function public.demo_expired_guests(max_age interval default interval '1 hour', max_rows integer default 50)
  returns table (id uuid)
  language sql
  stable
  security definer
  set search_path = ''
as $$
  select u.id
  from auth.users u
  where u.is_anonymous and u.created_at < pg_catalog.now() - max_age
  order by u.created_at
  limit max_rows;
$$;

revoke all on function public.demo_delete_old_notes(interval) from public, anon, authenticated, service_role;
revoke all on function public.demo_expired_files(interval, integer) from public, anon, authenticated;
revoke all on function public.demo_expired_guests(interval, integer) from public, anon, authenticated;
grant execute on function public.demo_expired_files(interval, integer) to service_role;
grant execute on function public.demo_expired_guests(interval, integer) to service_role;
