# Rally Web Frontend

Next.js (App Router, TypeScript, Tailwind CSS) web application for the Rally event discovery and ticketing platform. Communicates directly with the Express REST API using HTTP-only cookies.

---

## Architecture & Composition

The codebase follows a strict unidirectional layering rule applied on each feature:

```text
app/<route>/page.tsx  (thin route shell)
  └─> features/<domain>/components/*  (feature UI & forms)
        └─> features/<domain>/hooks/*  (state machines, URL filters, polling)
              └─> features/<domain>/api/*  (RTK Query injected endpoints)
                    └─> lib/api/baseApi.ts -> lib/api/baseQuery.ts
```

### Directory Layout

| Directory         | Responsibility                                                                                                                                                                                                          |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`        | App Router route groups: `(public)`, `(auth)`, `(attendee)`, `organizer`, `admin`, plus `sitemap.ts`, `robots.ts`, `error.tsx`, and `global-error.tsx`.                                                                 |
| `src/features/`   | Domain modules (`admin`, `auth`, `events`, `orders`, `organizer`, `payments`, `tickets`, `users`), each owning its `api/`, `components/`, `hooks/`, `schemas/`, `types/`, and `utils/`.                                 |
| `src/components/` | Cross-feature UI primitives (`ui/`), layout shells (`layout/`), role-aware navigation (`navigation/`), and shared states (`shared/`: `DataTable`, `Money`, `StatusBadge`, `ErrorBoundary`, `OfflineBanner`).            |
| `src/lib/`        | Infrastructure: `api/` (`baseApi`, `baseQuery`, `serverFetch`, `errors`), `constants/` (`routes`, `error-codes`, `categories`), `monitoring/` (`errorReporter`), and `utils/` (`url`, `date`, `money`, `authRedirect`). |
| `src/store/`      | Redux store (`makeStore`), centralized `TAG_TYPES`, and minimal client-only slices (`authSlice`, `uiSlice`).                                                                                                            |
| `e2e/`            | Playwright end-to-end and `@axe-core/playwright` accessibility suites.                                                                                                                                                  |

---

## RTK Query & Data Fetching

All client-side server state flows through a **single root API slice** (`src/lib/api/baseApi.ts`) rather than ad-hoc `fetch` calls or per-feature Redux thunks:

- **Code-Split Endpoint Injection:** Each feature injects its own endpoints via `baseApi.injectEndpoints(...)`, keeping domain bundles modular while sharing one normalized cache.
- **Centralized Cache Invalidation:** `src/store/api/tagTypes.ts` defines the canonical `TAG_TYPES` (`Me`, `Event`, `EventList`, `MyEvents`, `TicketType`, `Order`, `OrderList`, `Ticket`, `Application`, `User`, `OrganizerDashboard`, `EventSales`, `Attendee`, `EventAnalytics`, `AdminDashboard`, `Transaction`, `Settlement`, `PlatformFee`, `AuditLog`, `Moderation`). Cross-feature mutations (e.g., approving an organizer application or completing an order) invalidate all affected tags atomically.
- **Transport & Envelope Normalization (`baseQueryWithReauth`):**
  - Sends `credentials: 'include'` on every request so HTTP-only cookies are attached automatically.
  - Unwraps the Express response envelope (`{ success: true, data, meta }`) into `data` (or `{ items, meta }` for paginated lists) before data enters the cache.
  - Normalizes HTTP, Zod validation, `429`, `5xx`, `FETCH_ERROR`, and `TIMEOUT_ERROR` failures into a single `ApiError` shape via `parseApiError`.

---

## Crucial Architectural Decisions

For full context and security rationales, see [Decision.md](./Decision.md).

1. **RTK Query over Raw `fetch` + Custom Thunks:**
   Ticketing workflows (inventory checks, 10-minute holds, payment return polling, check-in mutations, and multi-portal admin queues) require request deduplication, polling, optimistic/tag-based invalidation, and uniform error normalization. RTK Query provides this out of the box without duplicating loading/error boilerplate in every component.
2. **HTTP-Only Cookies & Re-Auth Mutex (No Browser `supabase-js`):**
   Tokens never touch `localStorage` or JavaScript memory (`supabase-js` is excluded from the browser). When a `401` occurs, `baseQueryWithReauth` uses a single-flight promise mutex to run `POST /api/auth/refresh` once, preventing concurrent 401 refresh storms, then retries queued requests.
3. **Server Components vs. Client Islands (`serverFetch` Boundary):**
   Public SEO routes (`/`, `/events`, `/events/[eventId]`) fetch display data on the server via `src/lib/api/server.ts` (`serverFetch` with explicit `revalidate`) for fast first paint and metadata generation. Interactive or authenticated state (ticket availability, orders, dashboards) runs in Client Components via RTK Query. Server-fetched data is never copied into the Redux cache, avoiding dual-source synchronization bugs.
4. **Client-Only Route Guards (`RequireAuth` / `RequireRole`):**
   Because the frontend (Vercel) and Express API (Azure) are hosted cross-site, session cookies are host-only on the API origin (`SameSite=None; Secure`). Next.js edge middleware cannot inspect them, so `GET /api/auth/me` inside client guards is the authoritative UI gate while the backend enforces RBAC on every request.
5. **URL Search Params & Minimal Redux Store:**
   Filters, search, sorting, and pagination live in URL search params so views survive reloads and are shareable. Redux only holds RTK Query's cache plus two tiny client slices (`authSlice`, `uiSlice`).
6. **Decimal-String Money & Defensive Status Mapping:**
   Money is always transmitted and stored as decimal strings (never `Number` floats) and formatted via `Intl.NumberFormat` (`ETB`); client estimates use `decimal.js`. `StatusBadge` maps backend `CANCELLED` holds to `"Expired"` and falls back gracefully on unknown enums so deprecated backend states never crash the UI.

---

## Getting Started

1. Copy the environment template:
   ```bash
   cp .env.example .env.local
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```

The app runs at [http://localhost:3000](http://localhost:3000).

## Scripts

- `npm run dev` — Start the Next.js development server
- `npm run build` — Build for production
- `npm run start` — Start the production server
- `npm run lint` — Run ESLint
- `npm run typecheck` — Run TypeScript compiler checks (`tsc --noEmit`)
- `npm run test` — Run Vitest unit and hook tests
- `npm run test:e2e` — Run Playwright end-to-end and axe accessibility tests

## Running with the Backend Locally

1. **Ports:** Start the Express backend in `../backend` (defaults to `http://localhost:5000`), and run this Next.js app on `http://localhost:3000`.
2. **Environment:** Ensure `NEXT_PUBLIC_API_URL=http://localhost:5000` and `NEXT_PUBLIC_APP_URL=http://localhost:3000` in `.env.local`.
3. **CORS & Cookies:**
   - The backend's `CORS_ORIGINS` must include `http://localhost:3000` with `credentials: true`.
   - `localhost:3000` and `localhost:5000` share the `localhost` site, so `SameSite=Lax` cookies work across ports locally. Avoid mixing `127.0.0.1` and `localhost`.

## Deployment (Vercel)

- **Hosting:** Deployed on **Vercel** (`frontend/` root directory), connecting cross-site to the containerized Express API hosted on **Azure** (via GHCR).
- **Environment Variables:** Set `NEXT_PUBLIC_API_URL` and `API_URL_INTERNAL` to your Azure API origin (`https://...`), `NEXT_PUBLIC_APP_URL` to your Vercel URL (`https://rally-jet-seven.vercel.app`), and `NEXT_PUBLIC_ALLOWED_CHECKOUT_HOSTS=checkout.chapa.co`.
- **Cross-Site Auth & Security:** Because Vercel and Azure are cross-site, the backend uses `SameSite=None; Secure` (with `TRUST_PROXY=1`), host-only cookies (no `COOKIE_DOMAIN`), and `Origin`/`Referer` CSRF validation.
- See [RUNBOOK.md](./RUNBOOK.md) for incident troubleshooting (cookies/CORS, stuck payment confirmation, camera permissions).
- See [Decision.md](./Decision.md) for the full architectural decision log.
