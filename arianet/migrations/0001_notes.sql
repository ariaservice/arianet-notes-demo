-- The notes table: every signed-in user owns their own notes, and nobody else can see them.
-- Applied by «Git و Deploy» on every production deployment that has not run it yet (once per
-- project, in name order). Never edit a migration that has been applied: add a new file instead.

create table public.notes (
  id          bigint generated always as identity primary key,
  -- auth.uid() is the id of the signed-in user making the request, so the app never sends it.
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 200),
  body        text not null default '' check (char_length(body) <= 20000),
  -- The path of the note's image in the note-images bucket: <user id>/<file name>.
  image_path  text check (image_path is null or char_length(image_path) <= 1024),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.notes is 'Notes of the arianet-baas-starter sample app; each row belongs to one user.';

create index notes_user_id_created_at_idx on public.notes (user_id, created_at desc);

-- Keep updated_at current on every change.
create function public.notes_touch_updated_at() returns trigger
  language plpgsql
  set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger notes_touch_updated_at
  before update on public.notes
  for each row execute function public.notes_touch_updated_at();

-- Row level security: the anon key is public (it ships inside the site), so the policies below are
-- what actually protects the data. With RLS on and no policy, nobody but the service key sees a row.
alter table public.notes enable row level security;

-- Visitors who have not signed in get nothing at all, not even an empty select.
revoke all on table public.notes from anon;

-- One policy per action, each limited to the owner. (select auth.uid()) is evaluated once per
-- statement instead of once per row.
create policy "notes: owner can read" on public.notes
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "notes: owner can create" on public.notes
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "notes: owner can update" on public.notes
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "notes: owner can delete" on public.notes
  for delete to authenticated
  using ((select auth.uid()) = user_id);
