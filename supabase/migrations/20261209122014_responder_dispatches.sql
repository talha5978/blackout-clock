-- Responder dispatch / welfare-check tracking for monitored households
-- Allows responders to claim, mark en route, record contact/evacuation status, and leave field notes.

create table if not exists public.responder_dispatches (
  household_id uuid primary key references public.households (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'en_route', 'contacted', 'evacuated')),
  notes text,
  responder_id uuid references public.profiles (id) on delete set null,
  responder_name text,
  updated_at timestamptz not null default now()
);

comment on table public.responder_dispatches is 'Latest triage / welfare-check status recorded by responders for an opted-in or demo household';

create index if not exists responder_dispatches_status_idx
  on public.responder_dispatches (status);

create index if not exists responder_dispatches_responder_idx
  on public.responder_dispatches (responder_id);

drop trigger if exists responder_dispatches_set_updated_at on public.responder_dispatches;
create trigger responder_dispatches_set_updated_at
  before update on public.responder_dispatches
  for each row execute function public.set_updated_at();

-- Grants for Data API
grant select, insert, update, delete on table public.responder_dispatches to authenticated;
grant select, insert, update, delete on table public.responder_dispatches to service_role;

-- Row Level Security
alter table public.responder_dispatches enable row level security;

drop policy if exists "dispatches_select_responder" on public.responder_dispatches;
create policy "dispatches_select_responder"
  on public.responder_dispatches for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('responder', 'both')
    )
    and exists (
      select 1 from public.households h
      where h.id = household_id
        and (h.share_with_responders = true or h.is_demo = true)
    )
  );

drop policy if exists "dispatches_select_owner" on public.responder_dispatches;
create policy "dispatches_select_owner"
  on public.responder_dispatches for select
  to authenticated
  using (
    exists (
      select 1 from public.households h
      where h.id = household_id
        and h.user_id = (select auth.uid())
    )
  );

drop policy if exists "dispatches_insert_responder" on public.responder_dispatches;
create policy "dispatches_insert_responder"
  on public.responder_dispatches for insert
  to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('responder', 'both')
    )
    and exists (
      select 1 from public.households h
      where h.id = household_id
        and (h.share_with_responders = true or h.is_demo = true)
    )
  );

drop policy if exists "dispatches_update_responder" on public.responder_dispatches;
create policy "dispatches_update_responder"
  on public.responder_dispatches for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('responder', 'both')
    )
    and exists (
      select 1 from public.households h
      where h.id = household_id
        and (h.share_with_responders = true or h.is_demo = true)
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('responder', 'both')
    )
    and exists (
      select 1 from public.households h
      where h.id = household_id
        and (h.share_with_responders = true or h.is_demo = true)
    )
  );
