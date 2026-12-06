# TanStack Start Full-Stack Template

Production-ready application skeleton that mirrors the architecture you already use in **DonateNow** (React
Router Framework Mode), but built on **TanStack Start**.

## What this template gives you

| Your current pattern (React Router)                     | TanStack Start equivalent in this template            |
| ------------------------------------------------------- | ----------------------------------------------------- |
| `BaseService` + domain services taking `Request`        | Identical — `src/services/base.server.service.ts`     |
| `AuthService.getCurrentProfile()` + cookie cache        | Same class + `auth-cache.server.ts`                   |
| Protected layout loader + profile completeness redirect | `_authenticated.tsx` `beforeLoad`                     |
| Route loaders / actions                                 | Typed `createServerFn` + route `beforeLoad` / loaders |
| `createSupabaseClient(request)`                         | Same helper under `src/lib/supabase/`                 |
| `{ data, error }` + `ApiError`                          | Identical                                             |
| Zod schemas + react-hook-form                           | Identical                                             |
| shadcn/ui + Tailwind v4                                 | Ready (styles + utils already wired)                  |
| Supabase Auth (email + Google OAuth)                    | Full flow (login, signup, callback, logout)           |

## Project structure

```
src/
├── client.tsx                 # Browser entry
├── ssr.tsx                    # Server entry
├── router.tsx                 # Router + QueryClient factory
├── routeTree.gen.ts           # Generated route tree (hand-written for template)
├── styles.css                 # Tailwind v4 + theme tokens
│
├── routes/
│   ├── __root.tsx             # HTML shell, error boundary, toaster
│   ├── index.tsx              # Public landing (redirects if logged in)
│   ├── login.tsx
│   ├── signup.tsx
│   ├── logout.tsx
│   ├── auth.callback.ts       # OAuth code exchange
│   └── _authenticated/        # Protected layout group
│       ├── route.tsx          # Auth + profile-completeness gate
│       ├── feed.tsx
│       ├── complete-profile.tsx
│       └── dashboard.tsx
│
├── server/
│   └── auth.functions.ts      # createServerFn definitions for auth
│
├── services/
│   ├── base.server.service.ts
│   └── auth.service.server.ts
│
├── lib/
│   ├── supabase/supabase.server.ts
│   └── utils.ts               # cn()
│
├── schemas/
│   └── auth.ts
│
├── types/
│   └── database.ts            # Replace via `pnpm gen-types`
│
└── utils/
    ├── auth-cache.server.ts
    └── errors/ApiError.ts
```

## Quick start

```bash
# 1. Install
pnpm install

# 2. Environment
cp .env.example .env
# Fill SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, VITE_APP_URL

# 3. (Optional) Generate real DB types after linking Supabase
pnpm gen-types

# 4. Dev
pnpm dev
```

Open http://localhost:3000

## Architecture decisions (mapped to your codebase)

### 1. Service layer stays the same

Every service still receives the current `Request`, creates a cookie-aware Supabase client, and returns
`{ data, error }`. This means you can port `request.service.server.ts`, `donations.service.server.ts`, etc.
with almost zero changes.

### 2. Server functions instead of actions

```ts
// Instead of a React Router action
export const createRequestFn = createServerFn({ method: "POST" })
	.validator(requestSchema)
	.handler(async ({ data }) => {
		const request = getRequest();
		const service = new RequestService(request);
		// ...
	});
```

### 3. Protected routes via `beforeLoad`

`_authenticated.tsx` runs on every nested route. It:

- Calls `getCurrentUserFn`
- Redirects to `/login` if unauthenticated
- Redirects to `/complete-profile` if the profile is incomplete

Exactly the same control flow you already have.

### 4. Multi-tenant ready

Because every server function and service receives the request, you can inject tenant/org context the same way
you would in React Router (subdomain parsing, path prefix, or session claim). Add a middleware layer around
`createServerFn` when you need it.

## Next steps for a real product

1. Copy your existing domain services into `src/services/`.
2. Replace placeholder pages (`feed`, `dashboard`) with your real UI.
3. Add more Zod schemas under `src/schemas/`.
4. Wire TanStack Query for client-side lists (already in router context).
5. Deploy via Nitro (Cloudflare Workers, Node, Vercel, Railway, Netlify — all supported).

## Scripts

| Command          | Description                            |
| ---------------- | -------------------------------------- |
| `pnpm dev`       | Start Vite + TanStack Start dev server |
| `pnpm build`     | Production build                       |
| `pnpm start`     | Run production server                  |
| `pnpm typecheck` | TypeScript check                       |
| `pnpm gen-types` | Regenerate Supabase types              |

---

Template intentionally keeps the mental model you already know so migration cost is minimal while giving you
TanStack Start’s end-to-end type safety and server-function model.
