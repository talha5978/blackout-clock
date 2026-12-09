-- Grant Data API (anon / authenticated / service_role) table privileges.
-- Default table privileges on public tables created by postgres did not include
-- DML grants (SELECT/INSERT/UPDATE/DELETE), causing 42501 permission denied errors
-- even when RLS policies allowed access.

grant usage on schema public to anon, authenticated, service_role;

-- profiles: authenticated users can read/update their own row (enforced by RLS)
grant select, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.profiles to service_role;

-- households: anon can read demo rows; authenticated users can CRUD own / read shared (enforced by RLS)
grant select on table public.households to anon;
grant select, insert, update, delete on table public.households to authenticated;
grant select, insert, update, delete on table public.households to service_role;

-- simulation_runs: anon can read demo history; authenticated users can read/insert own (enforced by RLS)
grant select on table public.simulation_runs to anon;
grant select, insert on table public.simulation_runs to authenticated;
grant select, insert, update, delete on table public.simulation_runs to service_role;
