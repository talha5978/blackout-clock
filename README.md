# Blackout Clock

**Winter outage thermal readiness for households and first responders.**

Built for [Hackstead: Winterfest](https://hackstead.devpost.com/) — theme: **Winter Emergency Services**.

During a winter power outage, people do not know how long their home stays safe. Infants and elderly residents
are at risk sooner than everyone else, and responders have no shared signal for which households will reach
danger first. Blackout Clock closes that gap with a transparent thermal model, a household countdown and
action plan, and a responder triage map sorted by time-to-danger.

---

## The problem

When the grid fails in deep cold:

- Indoor temperature drops at different rates depending on insulation, size, and occupancy.
- Vulnerable people (infants, elderly, medical needs) cannot wait as long as a healthy adult.
- Generic checklists do not answer the only question that matters: **how many hours do we have?**
- Emergency teams lack a live, prioritised view of which homes will become unsafe first.

## The solution

**For households**

- Enter floor area, insulation quality, occupants, and vulnerable members.
- Optionally pin a location (or use live weather).
- Run Newton’s law of cooling against outdoor temperature.
- See a **countdown to the danger threshold**, a temperature curve, and a **timed action plan** (close rooms,
  consolidate heat, CO safety, contact help, evacuate).
- Save homes under **My Homes** and re-simulate in one click during an outage.
- Opt in to **share with responders** so your home can appear on the community triage list.

**For responders**

- **Responder command & triage** dashboard (role-gated).
- List of opted-in / demo households sorted by urgency (hours to danger).
- Filters: search, urgent (high/critical), vulnerable occupants, dispatch status.
- **Leaflet map** with CARTO basemap — markers coloured by risk.
- **Simulate storm** — force a cold outdoor temperature across demo homes and watch rankings update.
- **Dispatch tracking** — mark en route / contacted / evacuated with notes (`responder_dispatches`).

What stands out is a **real thermal simulation** behind the numbers, not a static checklist, plus a
**two-sided design** that covers individuals, communities, and first responders.

---

## Tech stack

| Layer        | Choice                                                                        |
| ------------ | ----------------------------------------------------------------------------- |
| Framework    | **TanStack Start** (Vite, React 19, file-based routing, SSR)                  |
| Language     | **TypeScript**                                                                |
| UI           | **Tailwind CSS v4**, **shadcn-style** components, Lucide icons, Sonner toasts |
| Forms        | React Hook Form + Zod                                                         |
| Auth & DB    | **Supabase** (Auth, Postgres, RLS)                                            |
| Server API   | Typed **`createServerFn`** + request-scoped service layer                     |
| Weather      | **Open-Meteo** (no API key)                                                   |
| Maps         | **Leaflet** + CARTO basemap tiles                                             |
| Thermal core | Pure TS Newton cooling model (`src/lib/thermal`)                              |

---

## Features at a glance

- Public **live simulation** (`/simulate`) — no account required
- Auth (email/password + Google OAuth via Supabase)
- Profile roles: `household` · `responder` · `both`
- **My Homes** (`/dashboard`) — CRUD, location picker, weather modes, cached simulations, dispatch status
  badges
- **Responders** (`/responders`) — triage list, map, storm stress-test, dispatch updates
- Migrations for `profiles`, `households`, `simulation_runs`, `responder_dispatches`
- Row Level Security policies for ownership and responder access

---

## Prerequisites

- Node.js 20+ (or current LTS)
- [pnpm](https://pnpm.io/)
- A free [Supabase](https://supabase.com/) project
- (Optional) [Supabase CLI](https://supabase.com/docs/guides/cli) via `pnpm dlx`

---

## Setup

### 1. Clone the repository

```bash
git clone https://github.com/talha5978/blackout-clock.git
cd blackout-clock
pnpm install
```

### 2. Environment variables

Copy the example env file and fill in your Supabase project values:

```bash
cp .env.example .env
```

Edit `.env`:

```env
# Supabase
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_PUBLISHABLE_KEY=your_anon_or_publishable_key
SUPABASE_SECRET_KEY=your_service_role_key

# App
VITE_APP_URL=http://localhost:3000
NODE_ENV=development

# Optional — CARTO basemap for the responder map
VITE_CARTO_BASEMAP_API_KEY=your_carto_key
```

Find URL and keys under **Supabase Dashboard → Project Settings → API**.

### 3. Database migrations

Migrations live in `supabase/migrations/`:

| File                                            | Purpose                                                                 |
| ----------------------------------------------- | ----------------------------------------------------------------------- |
| `20241208_blackout_clock_schema.sql`            | Core schema: profiles, households, simulation_runs, RLS, signup trigger |
| `20261209114022_grant_api_table_privileges.sql` | API role grants                                                         |
| `20261209122014_responder_dispatches.sql`       | Responder dispatch tracking                                             |

#### Option A — Supabase CLI (recommended)

```bash
# Log in to Supabase (browser flow)
pnpm dlx supabase login

# Link this folder to your remote project (use project ref from the dashboard URL)
pnpm dlx supabase link --project-ref YOUR_PROJECT_REF

# Push all migrations in supabase/migrations to the remote database
pnpm dlx supabase db push --remote
```

#### Option B — SQL Editor (manual)

1. Open **Supabase Dashboard → SQL Editor**.
2. Paste and run each migration file **in order** (oldest timestamp first).
3. Confirm tables `profiles`, `households`, `simulation_runs`, and `responder_dispatches` exist under **Table
   Editor**.

### 4. (Optional) Regenerate TypeScript types

After the schema is applied:

```bash
pnpm gen-types
```

### 5. Run the app

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## App routes

| Path                 | Access                | Description                                    |
| -------------------- | --------------------- | ---------------------------------------------- |
| `/`                  | Public                | Landing                                        |
| `/simulate`          | Public                | Guest thermal simulation                       |
| `/login` · `/signup` | Public                | Auth                                           |
| `/complete-profile`  | Auth                  | Name + role                                    |
| `/dashboard`         | Auth                  | **My Homes** — manage homes, weather, simulate |
| `/responders`        | Auth + responder role | **Triage** — list, map, storm sim, dispatches  |

---

## My Homes vs Responders (what the code does)

### My Homes (`/dashboard`)

- Lists the signed-in user’s households.
- Add / edit / delete homes (insulation, area, floors, occupants, vulnerable count, share toggle).
- **Location picker** + persisted location helper for weather context.
- **Weather controls** — live Open-Meteo or manual outdoor temperature.
- One-click **simulate** stores hours-to-danger, risk level, and curve inputs on the household.
- Shows **dispatch status** badges when responders have updated a shared home (`pending` → `en_route` →
  `contacted` → `evacuated`).

### Responders (`/responders`)

- Requires profile role `responder` or `both` (otherwise a clear access-required screen).
- Loads opted-in and demo households sorted by **last_hours_to_danger**.
- Search + filters: urgent risk, vulnerable occupants, dispatch status.
- **ResponderMap** (Leaflet + CARTO) with risk-coloured markers.
- **Simulate storm** forces a cold outdoor temp across demo homes and refreshes urgency ranking.
- Select a home → update **dispatch** status and notes (persisted in `responder_dispatches`).

---

## Thermal model (short)

Indoor temperature follows Newton’s law of cooling:

\[ T(t) = T_{\mathrm{out}} + (T_0 - T_{\mathrm{out}})\, e^{-k t} \]

- \(k\) depends on insulation tier, floor area, occupancy, and floors.
- Danger threshold is raised when vulnerable people are present.
- The inverse of the exponential gives **hours to danger**; the action plan is derived from that timeline.

Implementation: `src/lib/thermal/`.

---

## Scripts

| Command          | Description                           |
| ---------------- | ------------------------------------- |
| `pnpm dev`       | Development server                    |
| `pnpm build`     | Production build                      |
| `pnpm start`     | Run production server                 |
| `pnpm typecheck` | TypeScript check                      |
| `pnpm gen-types` | Regenerate Supabase types from remote |
| `pnpm format`    | Prettier                              |

---

## Project structure (high level)

```
src/
  components/     # HouseholdForm, SimulationResults, ResponderMap, AppHeader, …
  lib/thermal/    # Newton model + action plan
  lib/weather.ts  # Open-Meteo
  routes/         # File-based pages (public + _authenticated)
  server/         # createServerFn handlers
  services/       # AuthService, HouseholdService
  schemas/        # Zod
  types/          # Database types
supabase/
  migrations/     # SQL schema + RLS + dispatches
```

---

## License

Private / team project for Hackstead unless otherwise stated by the authors.

---

Built with TanStack Start, Supabase, and a transparent thermal model — so the countdown is physics, not a
guess.
