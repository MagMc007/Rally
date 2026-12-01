# Rally Web Frontend

Next.js (App Router, TypeScript, Tailwind CSS) web application for the Rally event discovery and ticketing platform.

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
   - The backend's `CORS_ORIGINS` must include `http://localhost:3000` (included by default in `backend/src/config/env.js`) with `credentials: true`.
   - `localhost:3000` and `localhost:5000` share the `localhost` site, so HTTP-only cookies (`access_token`, `refresh_token`) with `SameSite=Lax` work across ports in local development.
   - Avoid mixing `127.0.0.1` and `localhost` across frontend and backend URLs, as browsers treat them as different hosts for cookies and CORS.

## Production Deployment (Vercel + Azure)

- Set `NEXT_PUBLIC_API_URL` and `API_URL_INTERNAL` to your Azure API origin (`https://...`), `NEXT_PUBLIC_APP_URL` to your Vercel URL, and `NEXT_PUBLIC_ALLOWED_CHECKOUT_HOSTS=checkout.chapa.co`.
- Because Vercel and Azure are cross-site, the backend must use `SameSite=None; Secure` (with `TRUST_PROXY=1`) and host-only cookies (no `COOKIE_DOMAIN`).
- See [RUNBOOK.md](./RUNBOOK.md) for incident troubleshooting (cookies/CORS, stuck payment confirmation, camera permissions).
- See [Decision.md](./Decision.md) for architectural decisions.
