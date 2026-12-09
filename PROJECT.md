# Blackout Clock

Winter-emergency app for **Hackstead: Winterfest** (deadline Dec 20, 2026 4:00 pm CST).

Tells a household how many hours until their home becomes dangerous during a power outage, and shows
responders which homes will reach that point first.

## Stack

- **TanStack Start** (from [tss-template](https://github.com/talha5978/tss-template))
- TypeScript, Tailwind v4, shadcn/ui
- Supabase (Auth + Postgres + RLS)
- Open-Meteo (weather)
- Leaflet (responder map — upcoming)
- Recharts (temperature curve — upcoming)
- Pure Newton cooling model in `src/lib/thermal`

## Done

1. Project scaffolded from the TanStack Start template
2. Thermal simulation engine (`src/lib/thermal`)
3. Supabase schema + migration + Zod + DB types
4. **Household service** (`src/services/household.service.server.ts`)
    - CRUD for owned households
    - Guest + authenticated simulate
    - Cache results on household
    - Simulation history rows
    - Responder list (sorted by urgency)
    - Simulate Storm (batch re-sim on demo rows)
5. **Server functions** (`src/server/household.functions.ts`)
    - `listMyHouseholdsFn`, `getHouseholdFn`
    - `createHouseholdFn`, `updateHouseholdFn`, `deleteHouseholdFn`
    - `simulateFn`, `simulateExistingFn`
    - `listResponderHouseholdsFn`, `runStormSimulationFn`
6. Weather helper (`src/lib/weather.ts` — Open-Meteo)
7. Auth gate + complete-profile updated for roles (household / responder / both)
8. **UI**
    - Landing page (`/`)
    - Public simulator (`/simulate`) — form + countdown + curve + action plan
    - Authenticated dashboard — save homes, one-click re-simulate
    - Components: `HouseholdForm`, `SimulationResults` (SVG temp curve)

## Ordered next steps

1. `pnpm install` + configure `.env` with a Supabase project
2. Apply the migration SQL in the Supabase SQL editor
3. Responder dashboard (Leaflet map + sorted list)
4. Seed ~40 demo households + wire “Simulate Storm” button
5. Polish branding, deploy, record demo video, submit on Devpost

## Must-haves if time is short

- Simulation + countdown
- Responder dashboard
- Storm demo

Cut PWA and LLM-phrased plans first.
