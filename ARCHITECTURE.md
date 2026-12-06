# Architecture Guide — TanStack Start Template

This document explains how the template maps to your existing **DonateNow** (React Router Framework Mode)
architecture and how to extend it.

---

## 1. Request-scoped Service Layer (unchanged mental model)

```
Request
  └─► createSupabaseClient(request)
        └─► BaseService / AuthService / RequestService / …
              └─► { data, error: ApiError | null }
```

- Every service constructor takes the current `Request`.
- Cookies are read/written via the Supabase SSR helpers.
- Headers returned by the client must be merged into the final Response when you need to set cookies (login,
  logout, OAuth).

**Porting tip:** Copy any `*.service.server.ts` file almost as-is. Only the call site changes (from a
loader/action to a `createServerFn` handler).

---

## 2. Server Functions vs Loaders / Actions

| React Router Framework Mode                 | TanStack Start                                                                    |
| ------------------------------------------- | --------------------------------------------------------------------------------- |
| `export async function loader({ request })` | `createServerFn({ method: "GET" }).handler(...)` or route `beforeLoad` / `loader` |
| `export async function action({ request })` | `createServerFn({ method: "POST" }).validator(...).handler(...)`                  |
| `useLoaderData()`                           | `Route.useLoaderData()` or call the server fn from the component                  |
| Form actions / fetchers                     | Call the server fn from `onSubmit` or TanStack Query mutation                     |

Example of a domain server function you would add:

```ts
// src/server/request.functions.ts
export const createBloodRequestFn = createServerFn({ method: "POST" })
	.validator((data) => requestSchema.parse(data))
	.handler(async ({ data }) => {
		const request = getRequest();
		const service = new RequestService(request);
		const user = await new AuthService(request).requireUser();
		return service.create({ ...data, requester_id: user.id });
	});
```

---

## 3. Protected Route Group

```
/_authenticated          ← beforeLoad: auth + profile completeness
  /feed
  /dashboard
  /complete-profile
  /requests/new          ← add your real routes here
  /requests/$id
  /my-donations
  …
```

The `_authenticated` layout route is the direct equivalent of your `protected_layout.tsx`.

---

## 4. Auth Flow

1. **Email / password** → `loginWithPasswordFn` / `signupWithPasswordFn`
2. **Google OAuth** → `getGoogleAuthUrlFn` → redirect → `/auth/callback` → `exchangeCodeForSession`
3. **Session check** → `getCurrentUserFn` (uses the same in-memory cookie cache you already have)
4. **Logout** → `logoutFn` clears cache + signs out

---

## 5. Adding a new domain feature (example: Requests)

1. Create `src/services/request.service.server.ts` extending `BaseService`.
2. Create `src/schemas/request.ts` (Zod).
3. Create `src/server/request.functions.ts` with typed server functions.
4. Add routes under `src/routes/_authenticated/`.
5. Call the server functions from the page (or via TanStack Query).

---

## 6. Multi-tenant extension points

Because every server function receives the full `Request`, you can:

- Parse subdomain or path prefix (`/t/$tenantId/...`)
- Read an org claim from the JWT / session
- Inject tenant context into a custom middleware that wraps `createServerFn`

Recommended pattern for multi-tenant:

```ts
// middleware example
const withTenant = createMiddleware().server(async ({ next, request }) => {
	const tenantId = extractTenant(request); // subdomain / path / header
	return next({ context: { tenantId } });
});
```

Then use the context inside every server function that touches tenant data.

---

## 7. Deployment

TanStack Start uses Nitro under the hood. Official targets include:

- Cloudflare Workers
- Node.js / Docker
- Vercel
- Netlify
- Railway

No framework-specific lock-in.

---

## 8. Migration checklist from DonateNow

- [ ] Copy `app/services/*.server.ts` → `src/services/`
- [ ] Copy Zod schemas → `src/schemas/`
- [ ] Port each route: loader/action → `createServerFn` + route component
- [ ] Replace `useLoaderData` with either route loader data or direct server-fn calls
- [ ] Move UI components (Header, Footer, IntentSwitcher, etc.) under `src/components/`
- [ ] Run `pnpm gen-types` against the same Supabase project
- [ ] Update env vars and deploy

The service layer and error shape stay 100 % compatible, so most of the hard business logic ports without
rewriting.
