# Rally — Event Management & Ticketing Platform

Rally is a production-grade REST API backend for an end-to-end event management and ticketing platform built for the Ethiopian market. It enables organizers to create and publish events, attendees to discover and book tickets, and admins to moderate the platform — all with payments processed through **Chapa** (ETB currency).

**Version:** `1.0.0` &nbsp;|&nbsp; **Runtime:** Node.js (ESM) &nbsp;|&nbsp; **Database:** PostgreSQL via Supabase

---

## Table of Contents

1. [Core Concepts](#core-concepts)
2. [Architecture](#architecture)
3. [Architectural Decisions & Trade-offs](#architectural-decisions--trade-offs)
4. [Folder Structure](#folder-structure)
5. [Running the Application](#running-the-application)
6. [Testing](#testing)
7. [Deployment (Docker → GHCR → Azure)](#deployment-docker--ghcr--azure)

---

## Core Concepts

Rally has three primary actors:

| Actor | Capabilities |
|---|---|
| **Attendee** | Browse events, purchase tickets, request refunds, view order history |
| **Organizer** | Create & publish events, manage ticket types, check in attendees, request payouts |
| **Admin** | Approve organizer applications, moderate events, manage refunds & settlements, configure platform settings |

The core lifecycle is:

> **Attendee** discovers an event → places an order (inventory held for 10 minutes) → completes payment via Chapa checkout → receives e-ticket by email → presents QR code at the gate for check-in.

> **Organizer** applies for organizer status → receives admin approval → creates events → publishes → after the event completes, requests a payout → admin approves → Chapa bank transfer is initiated.

---

## Architecture

### Layered Design

```
HTTP Request
    └── Express Router
            └── Rate Limiter  →  Auth Middleware  →  RBAC Middleware
                    └── Zod Validation
                            └── Controller
                                    └── Service  (business logic)
                                            └── Repository  (Prisma ORM)
                                                        └── PostgreSQL (Supabase)
```

Each module under `src/modules/` owns its own controller, service, repository, routes, and validation — keeping concerns fully encapsulated. Cross-cutting concerns (auth, roles, rate limiting, error handling) live in `src/middleware/`.

### Key Technologies

| Layer | Technology |
|---|---|
| HTTP Framework | Express 4 |
| ORM | Prisma 7 (pg adapter, `withTransaction` helper) |
| Auth | Supabase Auth (JWT RS256) |
| Payments | Chapa (checkout, refunds, bank transfers) |
| Background Jobs | pg-boss (advisory-lock-guarded sweeps) |
| Email | Nodemailer + Google SMTP (pooled transport) |
| Validation | Zod |
| Logging | pino (structured JSON, secret redaction) |
| Rate Limiting | express-rate-limit (tiered per-route limiters) |
| API Docs | swagger-ui-express (OpenAPI 3.0) |

### Core Purchase Workflow

```mermaid
flowchart TD
    A([Attendee]) --> B[Sign Up / Log In]
    B --> C[Browse & Discover Events]
    C --> D[Select Ticket Type & Place Order]
    D --> E{Inventory Available?}
    E -- No --> F([Order Rejected])
    E -- Yes --> G[Inventory Held for 10 min]
    G --> H[Initiate Payment → Chapa Checkout URL]
    H --> I([Attendee Pays on Chapa Gateway])
    I --> J[Chapa Webhook → HMAC Verified]
    J --> K[Payment Confirmed → Tickets Issued]
    K --> L[Ticket Email Sent]
    L --> M[Attendee Presents QR at Gate]
    M --> N([Check-In Complete])
```

### Organizer & Payout Workflow

```mermaid
flowchart TD
    O([Organizer]) --> P[Submit Organizer Application]
    P --> Q[Admin Reviews Application]
    Q -- Rejected --> R([Application Denied])
    Q -- Approved --> S[Role Promoted to ORGANIZER]
    S --> T[Create Event in DRAFT]
    T --> U[Add Ticket Types & Pricing]
    U --> V[Publish Event]
    V --> W[Event Runs & Completes]
    W --> X[Organizer Requests Payout]
    X --> Y[Admin Approves Settlement]
    Y --> Z[Chapa Bank Transfer Initiated]
    Z --> AA([Funds Disbursed to Organizer])
```

---

## Architectural Decisions & Trade-offs

### 1. PostgreSQL (via Supabase) over MongoDB / NoSQL
- **Decision:** Use relational PostgreSQL as the single system of record, accessed through Prisma ORM with targeted raw SQL for row-level locking.
- **Why:** Ticketing, inventory holds, payments, refunds, and organizer settlements require strict ACID guarantees. Rally relies on database-level `CHECK` constraints (`sold_quantity <= quantity`), foreign key integrity, and pessimistic row locking (`SELECT ... FOR UPDATE` and `FOR UPDATE SKIP LOCKED`) inside interactive transactions (`withTransaction`) to prevent overselling under concurrent bookings and prevent duplicate webhook/payout processing.
- **Trade-off:** Schema evolution requires explicit SQL migrations (`prisma migrate`), and connecting through Supabase's transaction pooler requires maintaining two connection strings (`DATABASE_URL` for pooled runtime traffic and `DIRECT_URL` for migrations and session-level locks).

### 2. pg-boss over Redis / BullMQ for Background Jobs
- **Decision:** Persist and schedule background jobs (order hold expiration, payment reconciliation, event completion, refund batches, email dispatch) in PostgreSQL using `pg-boss`.
- **Why:** Reusing the existing PostgreSQL database eliminates the operational overhead, hosting cost, and failure surface of running a separate Redis cluster. Sweeps combine `pg-boss` with PostgreSQL advisory locks (`tryAcquireAdvisoryXactLock`) and `FOR UPDATE SKIP LOCKED` so concurrent workers never double-process expired orders or refund batches.
- **Trade-off:** Lower raw throughput and slightly higher polling latency than an in-memory broker like Redis + BullMQ, and job traffic shares database connections/IOPS with API queries (mitigated by routing `pg-boss` over `DIRECT_URL`).

### 3. Modular Monolith over Microservices
- **Decision:** Structure the backend as a layered modular monolith (`routes → validation → controller → service → repository`) with isolated domain folders under `src/modules/`.
- **Why:** Services can compose multiple repositories and `audit.log(..., tx)` calls within a single ACID database transaction without distributed transaction complexity (Sagas/2PC), network serialization overhead, or multi-repo deployment friction.
- **Trade-off:** All modules scale together as one process and require strict discipline around module boundaries (controllers never touch Prisma directly; cross-module writes go through service boundaries).

### 4. In-Memory Rate Limiting (`MemoryStore`) over a Shared Redis Store
- **Decision:** Use `express-rate-limit` with its default `MemoryStore` and tiered per-route limiters (global, auth, discovery, mutation, admin).
- **Why:** Keeps infrastructure lean with zero external cache dependencies while still protecting hot discovery endpoints, auth routes, and write mutations out of the box.
- **Trade-off:** Rate-limit counters live per Node process and reset on restart. Scaling horizontally behind a load balancer will require swapping in a shared store (such as Redis) to enforce limits globally across instances.

### 5. Short Interactive Transactions + External Calls Outside `tx`
- **Decision:** Never perform HTTP calls to Chapa or SMTP inside a Prisma transaction. Persist intent/state first, call external gateways outside the transaction with timeouts and `Idempotency-Key` headers, and verify state via webhooks and periodic reconciliation sweeps.
- **Why:** Prevents slow or hanging third-party HTTP responses from holding PostgreSQL row locks (`FOR UPDATE`) and exhausting the connection pool.
- **Trade-off:** Payment and refund records are briefly eventually consistent between gateway initiation and webhook/reconciliation confirmation, requiring idempotent state transitions and reconciliation jobs (`payment-reconcile.job.js`, `refund.job.js`).

### 6. Supabase Auth Delegation + Database Sync over Custom Password/JWT Auth
- **Decision:** Delegate credential storage, password hashing, and JWT issuance to Supabase Auth, while synchronizing `auth.users` into `public.users` via a PostgreSQL trigger and idempotent `upsert` on auth endpoints.
- **Why:** Avoids re-implementing password security, token rotation, and email verification while keeping local RBAC roles (`USER`, `ORGANIZER`, `ADMIN`) queryable via foreign keys in `public`.
- **Trade-off:** Introduces a runtime dependency on Supabase Auth for signup/login/refresh (guarded by configurable `SUPABASE_TIMEOUT_MS` on admin client calls).

### 7. HMAC-Signed QR Payloads + Transactional Check-In
- **Decision:** Encode non-sequential CSPRNG ticket codes (`generateTicketCode`) alongside an HMAC signature (`QR_SIGNING_SECRET`), and enforce single-use gate validation inside a `FOR UPDATE` transaction.
- **Why:** Tampered or forged QR payloads fail signature verification immediately, while database row locking guarantees a ticket cannot be checked in twice concurrently at separate gate scanners.
- **Trade-off:** Rotating `QR_SIGNING_SECRET` invalidates existing QR payloads unless multi-secret verification is introduced.

---

## Folder Structure

```
backend/
│
├── docs/
│   └── RUNBOOK.md                    # Operational runbook: deploy, rollback, job monitoring
│
├── prisma/
│   ├── migrations/                   # Versioned SQL migration history (prisma migrate deploy)
│   ├── schema.prisma                 # Single source of truth for all models, enums, and indexes
│   └── seed.js                       # Idempotent seed: platform settings, fee history, admin user
│
├── src/
│   │
│   ├── app.js                        # Express app: helmet, CORS, body-parser, rate limiters, routes
│   ├── server.js                     # HTTP server entry point with graceful shutdown
│   │
│   ├── config/
│   │   ├── env.js                    # Validated environment variables (throws on missing required vars)
│   │   └── supabase.js               # Supabase admin client with configurable fetch timeout
│   │
│   ├── database/
│   │   └── client.js                 # Prisma client singleton (pg adapter) + withTransaction helper
│   │
│   ├── docs/
│   │   └── swagger.js                # OpenAPI 3.0 spec + swagger-ui-express mount at /api-docs
│   │
│   ├── integrations/
│   │   ├── chapa/
│   │   │   └── client.js             # Chapa SDK: initializePayment, verifyPayment, refundPayment,
│   │   │                             #   transferToBank, verifyTransfer (idempotency keys, timeouts)
│   │   └── smtp/
│   │       └── client.js             # Nodemailer pooled transport: sendMail, verifySmtpConnection,
│   │                                 #   closeSmtpTransporter
│   │
│   ├── jobs/
│   │   ├── coordinator.js            # runTrackedSweep, drainActiveSweeps, tryAcquireAdvisoryXactLock
│   │   ├── queue.js                  # pg-boss setup: registerWorker, startQueue, stopQueue
│   │   ├── order-expiration.job.js   # Expire unpaid orders; release held inventory
│   │   ├── payment-reconcile.job.js  # Reconcile pending payments against Chapa status
│   │   ├── event-completion.job.js   # Mark past events as COMPLETED
│   │   ├── refund.job.js             # Batch-process approved refunds via Chapa
│   │   └── email.job.js              # Drain the email dispatch queue
│   │
│   ├── middleware/
│   │   ├── auth.js                   # requireAuth, optionalAuth (Supabase JWT decode + DB upsert)
│   │   ├── role.js                   # requireRole(role) RBAC guard
│   │   ├── validate.js               # Zod schema middleware (body / query / params)
│   │   ├── rateLimit.js              # Tiered limiters (global, auth, discovery, mutation, admin)
│   │   │                             #   + verifyWebhookIp IP allowlist guard
│   │   └── error.js                  # Centralised error handler: maps AppError / Zod / Prisma →
│   │                                 #   uniform { error: { code, message } } envelope
│   │
│   ├── modules/
│   │   ├── auth/                     # Signup, login, token refresh, session management, logout
│   │   ├── users/                    # Profile management, admin role assignment
│   │   ├── organizer/                # Application workflow, payout requests, payout webhook
│   │   ├── events/                   # Event CRUD, publish/cancel, moderation, analytics
│   │   ├── tickets/                  # Ticket issuance, HMAC QR generation/verification (qr.js), check-in
│   │   ├── orders/                   # Order placement, inventory hold, hold expiry
│   │   ├── payments/                 # Chapa checkout initiation, webhook handler, reconciliation
│   │   ├── admin/                    # Dashboard, refund management, settlements, audit logs,
│   │   │                             #   platform settings
│   │   ├── audit/                    # Immutable audit log service and repository
│   │   └── notifications/            # Template rendering, email dispatching, notification records
│   │
│   ├── routes/
│   │   └── health.js                 # GET /health — liveness probe with DB connectivity check
│   │
│   ├── scripts/
│   │   ├── test-smtp.js              # Verify SMTP credentials and connectivity
│   │   └── view-queue.js             # Inspect live pg-boss job queue state
│   │
│   └── utils/
│       ├── errors.js                 # AppError hierarchy: NotFoundError, ConflictError,
│       │                             #   ForbiddenError, ValidationError, RateLimitError, …
│       ├── logger.js                 # pino logger factory with configurable secret redaction paths
│       └── pagination.js             # Cursor/offset pagination helpers
│
├── tests/                            # 52 Vitest test files (610 tests)
│   ├── *.test.js                     # Unit tests (service layer, mocked repositories)
│   ├── *.routes.test.js              # Integration tests (Supertest, real DB)
│   ├── security.audit.test.js        # Security hardening assertions
│   ├── rateLimit.test.js             # Rate limiter header and 429 behaviour
│   └── reliability.test.js           # Job concurrency, graceful shutdown, timeout guards
│
├── .env.example                      # Environment variable template (copy to .env)
├── package.json                      # v1.0.0 — npm scripts, dependencies
├── prisma.config.js                  # Prisma CLI configuration
└── vitest.config.js                  # Vitest: forks pool, per-file isolation
```

---

## Running the Application

### Prerequisites

- **Node.js** v20 or later
- **PostgreSQL** — a [Supabase](https://supabase.com) project is recommended (provides auth, pooler, and direct connection URLs)
- A **Chapa** account (sandbox keys work for development)
- A **Google account** with an [App Password](https://support.google.com/accounts/answer/185833) configured for SMTP

### 1. Configure Environment Variables

```bash
cp .env.example .env
```

Open `.env` and populate every variable. The key distinction between the two database URLs:

| Variable | Connection Type | Used For |
|---|---|---|
| `DATABASE_URL` | Pooled (Supavisor / pgBouncer, transaction mode) | Runtime queries |
| `DIRECT_URL` | Direct (non-pooled) | Prisma migrations only |

Both values come from your Supabase project → **Settings → Database → Connection string**.

### 2. Install Dependencies

```bash
npm install
```

> `postinstall` automatically runs `prisma generate` to build the Prisma client.

### 3. Run Database Migrations

**Development** (creates migration files, applies immediately):
```bash
npm run prisma:migrate
```

**Production / staging** (applies existing migrations only — never generates new ones):
```bash
npm run prisma:deploy
```

### 4. Seed the Database

Populates platform settings, default fee history, and an admin user. The seed is fully idempotent — safe to re-run.

```bash
npm run prisma:seed
```

### 5. Start the Server

**Development** (file-watcher, auto-restart on changes):
```bash
npm run dev
```

**Production:**
```bash
npm start
```

The server starts on `PORT` (default `5000`). The interactive API reference is available at:

```
GET /api-docs
```

---

## Testing

### Run the Full Test Suite

```bash
npm test
```

Executes all **52 test files / 610 tests** via Vitest (forks pool, per-file isolation).

### Test Categories

| Category | Files | Description |
|---|---|---|
| Unit | `*.test.js` | Service-layer logic with mocked repositories and integrations |
| Integration | `*.routes.test.js` | Full HTTP round-trips via Supertest against a real test database |
| Security | `security.audit.test.js` | Helmet headers, CORS rejection, body-size limits, SQL parameterisation |
| Rate Limiting | `rateLimit.test.js` | 429 responses, `Retry-After` headers, per-route limiter behaviour |
| Reliability | `reliability.test.js` | Advisory-lock concurrency, graceful shutdown drain, external call timeouts |

### Watch Mode

```bash
npm run test:watch
```

### Utility Scripts

```bash
# Verify SMTP credentials and connectivity
npm run test:smtp

# Inspect the live pg-boss job queue (job states, counts, failures)
npm run queue
```

---

## Deployment (Docker → GHCR → Azure)

The backend is containerized using a multi-stage [Dockerfile](./Dockerfile) (`node:22-alpine`, non-root `node` user, built-in `/health` check) and [docker-compose.yml](./docker-compose.yml).

### Container Registry & Azure Pipeline

1. **Build & Publish to GHCR:**
   ```bash
   docker build -t ghcr.io/<owner>/rally-backend:latest .
   docker push ghcr.io/<owner>/rally-backend:latest
   ```
2. **Deploy to Azure:**
   Pull the `ghcr.io/<owner>/rally-backend:latest` image into **Azure Container Apps** (or **Azure App Service for Containers**) listening on port `5000` with `/health` configured as the health probe.
3. **Production Environment Variables (Azure):**
   - `NODE_ENV=production` and `TRUST_PROXY=1`
   - `CORS_ORIGINS=https://rally-jet-seven.vercel.app` (exact Vercel origin, never `*` with credentials)
   - `FRONTEND_URL=https://rally-jet-seven.vercel.app`
   - `CHAPA_CALLBACK_URL` and `CHAPA_RETURN_URL` pointing to your Azure API and Vercel frontend respectively
   - Leave `COOKIE_DOMAIN` unset (host-only cookies on Azure) and `COOKIE_SAME_SITE` unset (defaults to `none` with `Secure=true` in production for cross-site Vercel requests)

### Local Container Testing

```bash
docker compose up -d --build
```
