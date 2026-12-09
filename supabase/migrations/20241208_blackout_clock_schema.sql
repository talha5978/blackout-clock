-- Blackout Clock schema
-- Run against a fresh Supabase project (or after dropping the placeholder tables from the template).

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Profiles (extends auth.users)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  role text not null default 'household'
    check (role in ('household', 'responder', 'both')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'App-level user profile linked 1:1 with auth.users';
comment on column public.profiles.role is 'household = can manage home data; responder = can view opted-in map; both = both capabilities';

-- ---------------------------------------------------------------------------
-- Households
-- ---------------------------------------------------------------------------
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  -- Demo / seed rows have null user_id and is_demo = true
  is_demo boolean not null default false,

  label text, -- optional friendly name e.g. "Main house"

  -- Thermal inputs
  floor_area_m2 numeric(8,2) not null check (floor_area_m2 > 0),
  insulation text not null
    check (insulation in ('poor', 'average', 'good', 'excellent')),
  floors smallint not null default 1 check (floors between 1 and 5),
  occupants smallint not null default 1 check (occupants >= 0),
  vulnerable_count smallint not null default 0 check (vulnerable_count >= 0),

  -- Location (for weather + map)
  latitude double precision,
  longitude double precision,
  address_text text,

  -- Sharing & privacy
  share_with_responders boolean not null default false,

  -- Cached last simulation (avoids recompute on every dashboard load)
  last_outdoor_temp_c numeric(5,2),
  last_hours_to_danger numeric(8,2),
  last_danger_threshold_c numeric(5,2),
  last_risk_level text
    check (last_risk_level is null or last_risk_level in ('low', 'moderate', 'high', 'critical')),
  last_simulated_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.households is 'Physical homes with thermal characteristics and optional location for weather + responder map';
comment on column public.households.share_with_responders is 'When true, household appears on the community responder dashboard';
comment on column public.households.is_demo is 'Seeded rows used by the Simulate Storm demo; not owned by a real user';

create index if not exists households_user_id_idx on public.households (user_id);
create index if not exists households_share_idx on public.households (share_with_responders)
  where share_with_responders = true;
create index if not exists households_demo_idx on public.households (is_demo)
  where is_demo = true;
create index if not exists households_urgency_idx on public.households (last_hours_to_danger)
  where share_with_responders = true and last_hours_to_danger is not null;

-- ---------------------------------------------------------------------------
-- Optional simulation history (useful for audit / graphs later)
-- ---------------------------------------------------------------------------
create table if not exists public.simulation_runs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  outdoor_temp_c numeric(5,2) not null,
  indoor_start_c numeric(5,2) not null default 20,
  hours_to_danger numeric(8,2),
  danger_threshold_c numeric(5,2),
  risk_level text check (risk_level in ('low', 'moderate', 'high', 'critical')),
  k_value numeric(10,6),
  created_at timestamptz not null default now()
);

create index if not exists simulation_runs_household_idx
  on public.simulation_runs (household_id, created_at desc);

-- ---------------------------------------------------------------------------
-- updated_at trigger helper
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists households_set_updated_at on public.households;
create trigger households_set_updated_at
  before update on public.households
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Auto-create profile on signup
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email),
    'household'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.simulation_runs enable row level security;

-- Profiles: users can read/update only their own row
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id);

-- Households: owner full access
drop policy if exists "households_select_own" on public.households;
create policy "households_select_own"
  on public.households for select
  using (auth.uid() = user_id or is_demo = true);

drop policy if exists "households_insert_own" on public.households;
create policy "households_insert_own"
  on public.households for insert
  with check (auth.uid() = user_id and is_demo = false);

drop policy if exists "households_update_own" on public.households;
create policy "households_update_own"
  on public.households for update
  using (auth.uid() = user_id and is_demo = false);

drop policy if exists "households_delete_own" on public.households;
create policy "households_delete_own"
  on public.households for delete
  using (auth.uid() = user_id and is_demo = false);

-- Responders can read opted-in (or demo) households for the community map
-- (role check is soft — real enforcement can also happen in the service layer)
drop policy if exists "households_select_shared" on public.households;
create policy "households_select_shared"
  on public.households for select
  using (
    share_with_responders = true
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role in ('responder', 'both')
    )
  );

-- Simulation runs: owner of the household can read/write
drop policy if exists "sim_runs_select" on public.simulation_runs;
create policy "sim_runs_select"
  on public.simulation_runs for select
  using (
    exists (
      select 1 from public.households h
      where h.id = household_id
        and (h.user_id = auth.uid() or h.is_demo = true)
    )
  );

drop policy if exists "sim_runs_insert" on public.simulation_runs;
create policy "sim_runs_insert"
  on public.simulation_runs for insert
  with check (
    exists (
      select 1 from public.households h
      where h.id = household_id and h.user_id = auth.uid()
    )
  );
