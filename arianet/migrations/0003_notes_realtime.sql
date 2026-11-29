-- Live updates: put public.notes in the publication Realtime reads (Postgres Changes). Every
-- subscriber still receives only the rows its select policy lets it see, so a user's other tabs
-- and devices see their changes and nobody else does.
do $$
begin
  if not exists (select 1 from pg_catalog.pg_publication where pubname = 'baas_realtime') then
    create publication baas_realtime;
  end if;
end
$$;

alter publication baas_realtime add table public.notes;
