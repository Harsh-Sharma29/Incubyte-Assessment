# Event Ticket Booking System

Incubyte technical assessment — full-stack Event Ticket Booking System built using strict **Red → Green → Refactor** Test-Driven Development (TDD). It pairs a layered Express + PostgreSQL + Prisma REST API with a responsive React + TypeScript + Vite + Tailwind CSS single-page application featuring concurrency-safe seat reservations, INR minor-unit formatting, price snapshot preservation, owner-only cancellations, and database-backed role-based access control.

## Features

- **User Authentication & DB-Backed RBAC:** Public `USER` registration (`bcrypt` cost 12, password policy >= 8 chars & <= 72 UTF-8 bytes), email normalization, `HS256` JWT login, `sessionStorage` token restoration via `GET /api/auth/me`, automatic `401` session cleanup, and database-verified `USER`/`ADMIN` authorization (`authorizeRole`).
- **Protected Event Discovery & Search:** Authenticated event listing (`GET /api/events`) and combined multi-filter search (`GET /api/events/search`) by name, venue, category, inclusive date range, and inclusive INR price range (converted safely to integer cents).
- **Concurrency-Safe Ticket Booking:** Interactive booking dialog with positive integer validation, live minor-unit INR total calculation, duplicate-submission prevention, and PostgreSQL `SELECT ... FOR UPDATE` transactions preventing concurrent overselling.
- **Booking History & Owner-Only Cancellation:** `/bookings` history displaying `CONFIRMED` and `CANCELLED` reservations (`bookedAt DESC, id ASC`) with locked ticket-price snapshots and preserved metadata even after event updates or soft deletion, plus modal-confirmed owner-only cancellation (`NO ADMIN bypass`) restoring seats atomically once.
- **Admin Event Management:** Dedicated `/admin/events` console for `ADMIN` users to create events, edit editable details without altering capacity, expand capacity transactionally via `POST /api/events/:id/add-seats`, and soft-delete events (`deletedAt`) while preserving historical bookings.

## Technology Stack

- **Backend:** Node.js 22+, Express.js, TypeScript, Zod, JSON Web Tokens (`jsonwebtoken`), `bcrypt`
- **Database & ORM:** PostgreSQL 16 (isolated dev & test containers via Docker Compose), Prisma ORM
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router v6
- **Testing:** Vitest, Supertest, React Testing Library, `@testing-library/user-event`, jsdom

## Architecture

### Backend Architecture (`backend/src/`)

Clean layered architecture keeping route handlers and controllers thin while domain rules and PostgreSQL transactions stay in services:

- **`config/`**: Zod-validated runtime configuration (`env.ts`)
- **`database/`**: Singleton Prisma PostgreSQL client and graceful disconnect (`prisma.ts`)
- **`validators/`**: Strict Zod schemas for auth, events, search filters, seat additions, and bookings
- **`middleware/`**: Database-backed `authenticate`, `authorizeRole`, Zod `validateBody`/`validateParams`/`validateQuery`, centralized `errorHandler`, and `notFoundHandler`
- **`services/`**: `auth.service.ts`, `event.service.ts`, `booking.service.ts`, `health.service.ts`
- **`controllers/` & `routes/`**: Express routers wired inside `app.ts`; server startup and shutdown inside `server.ts`

### Frontend Architecture (`frontend/src/`)

Modular React SPA organized by layer:

- **`api/`**: Centralized HTTP `apiRequest` client (`client.ts` reading `VITE_API_BASE_URL`, attaching `Bearer` tokens, normalizing `400`/`401`/`403`/`404`/`409` errors, shielding raw `5xx` errors, and triggering `401` logout), plus `auth.api.ts`, `events.api.ts`, `bookings.api.ts`
- **`context/` & `hooks/`**: `AuthContext` + `useAuth`, `ToastContext` + `useToast`
- **`routes/`**: `ProtectedRoute` and `AdminRoute`
- **`utils/format.ts`**: INR currency formatting (`Intl.NumberFormat('en-IN')`), float-safe `rupeesToCents` / `centsToRupeesInput`, minor-unit totals, local/UTC `datetime-local` round-tripping, and UTF-8 byte checks
- **`components/`**: `layout/` (`Navbar`, `Sidebar`, `Footer`, `AppLayout`), `ui/` (`Button`, `Input`, `Modal`, `Loader`, `SkeletonCardGrid`, `EmptyState`, `ErrorMessage`), `events/` (`EventCard`, `EventFilters`, `BookingModal`, `EventForm`), `bookings/` (`BookingCard`)
- **`pages/`**: `LoginPage`, `RegisterPage`, `EventsPage`, `MyBookingsPage`, `AdminEventsPage`, `NotFoundPage`

### Repository Structure

```text
.
├── backend/            # Express API, layered services, Prisma schema & migrations, Vitest + Supertest suites
├── frontend/           # React + TypeScript + Vite + Tailwind CSS SPA + RTL unit/component suites
├── prompts/            # Placeholders & export instructions for complete unedited ChatGPT & Antigravity logs
├── reports/            # Actual verification report (reports/test-report.txt)
├── screenshots/        # Manual screenshot capture guide (screenshots/README.md)
├── docker-compose.yml  # Isolated PostgreSQL dev (5432) and test (5433) services bound to 127.0.0.1
├── package.json        # Root workspace helper scripts
└── README.md
```

## Database Schema

Defined in [`backend/prisma/schema.prisma`](./backend/prisma/schema.prisma) and enforced at the PostgreSQL layer via [`20261210161200_init/migration.sql`](./backend/prisma/migrations/20261210161200_init/migration.sql):

- **Enums:** `UserRole` (`USER` | `ADMIN`), `BookingStatus` (`CONFIRMED` | `CANCELLED`)
- **`users` (`User`):** `id` (UUID PK), `name`, `email` (`UNIQUE`), `password_hash`, `role` (`USER` default), `created_at`, `updated_at`
- **`events` (`Event`):** `id` (UUID PK), `event_code` (`UNIQUE`), `name`, `venue`, `category`, `starts_at`, `ticket_price_cents`, `total_seats`, `available_seats`, `created_by_id` (FK → `users.id`, `ON DELETE RESTRICT`), `created_at`, `updated_at`, `deleted_at` (soft-delete timestamp); indexed on `(deleted_at, starts_at)`, `(category)`, and `(venue)`
- **`bookings` (`Booking`):** `id` (UUID PK), `user_id` (FK → `users.id`, `ON DELETE RESTRICT`), `event_id` (FK → `users.id` → `events.id`, `ON DELETE RESTRICT`), `tickets`, `ticket_price_cents` (price snapshot), `total_price_cents`, `booked_at`, `status` (`CONFIRMED` default), `cancelled_at`; indexed on `(user_id, booked_at)` and `(event_id, status)`
- **9 PostgreSQL `CHECK` Integrity Constraints:**
  1. `events.ticket_price_cents >= 0`
  2. `events.total_seats >= 1`
  3. `events.available_seats >= 0`
  4. `events.available_seats <= events.total_seats`
  5. `bookings.tickets >= 1`
  6. `bookings.ticket_price_cents >= 0`
  7. `bookings.total_price_cents >= 0`
  8. `bookings.total_price_cents = bookings.tickets * bookings.ticket_price_cents`
  9. `(status = 'CONFIRMED' AND cancelled_at IS NULL) OR (status = 'CANCELLED' AND cancelled_at IS NOT NULL)`

## Prerequisites

- Node.js 22+ and npm
- Docker Desktop (running for isolated PostgreSQL development and test databases)

## Environment Variables

Copy the `.env.example` templates after cloning. Never commit `.env` or `.env.test` files (all real `.env*` files are excluded by `.gitignore`):

**Windows PowerShell:**

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item backend\.env.test.example backend\.env.test
Copy-Item frontend\.env.example frontend\.env
```

- **`backend/.env`** (Development API):
  - `NODE_ENV=development`
  - `PORT=4000`
  - `DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/event_booking_dev?schema=public`
  - `JWT_SECRET` — replace with a strong development secret (minimum 32 characters)
  - `JWT_EXPIRES_IN=1d`
  - `CORS_ORIGIN=http://localhost:5173`
  - `ADMIN_SEED_NAME`, `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD` (12+ chars; used strictly by `db:seed`)
- **`backend/.env.test`** (Automated Test Database):
  - `NODE_ENV=test`, `PORT=4001`, `DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/event_booking_test?schema=public`
- **`frontend/.env`** (Vite Client):
  - `VITE_API_BASE_URL=http://localhost:4000/api`

## Setup Instructions (Fresh Clone — Windows PowerShell)

### 1. PostgreSQL & Docker Setup

Start both PostgreSQL containers (`postgres_dev` on `127.0.0.1:5432` and `postgres_test` on `127.0.0.1:5433`) and wait for Docker healthchecks:

```powershell
docker compose up -d --wait
```

### 2. Backend Setup

```powershell
npm --prefix backend install
npm --prefix backend run db:generate
npm --prefix backend run db:migrate:deploy
npm --prefix backend run db:migrate:test
```

### 3. Admin Account Setup (Development Only)

Public registration (`POST /api/auth/register`) always creates a `USER` account. To provision a development `ADMIN` account safely:

1. Edit `backend\.env` and set `JWT_SECRET` (32+ chars) plus `ADMIN_SEED_NAME`, `ADMIN_SEED_EMAIL`, and `ADMIN_SEED_PASSWORD` (12+ chars).
2. Run the seed script (guarded to execute only when `NODE_ENV=development`):

```powershell
npm --prefix backend run db:seed
```

### 4. Frontend Setup

```powershell
npm --prefix frontend install
```

## How to Run the Application

Open two **Windows PowerShell** terminals from the repository root:

```powershell
# Terminal 1 — Start Express backend API (http://localhost:4000)
npm run backend:dev

# Terminal 2 — Start Vite React SPA (http://localhost:5173)
npm run frontend:dev
```

Then open `http://localhost:5173` in your browser.

For compiled builds:

```powershell
npm --prefix backend run build
npm --prefix frontend run build
```

## Authentication, Authorization & Business Rules

- **Registration & Login:** `POST /api/auth/register` validates name, normalizes email (trim + lowercase), enforces password policy (`>= 8` chars, non-whitespace, `<= 72` UTF-8 bytes), hashes with `bcrypt` cost 12, handles `P2002` concurrency races, ignores/rejects any client-supplied role fields, and issues an `HS256` JWT. `POST /api/auth/login` returns identical generic `401` errors for unknown email or wrong password.
- **Database-Backed RBAC:** `authenticate` verifies JWT signatures and fetches the current user record from PostgreSQL; `authorizeRole(UserRole.ADMIN)` verifies the live database role so demoted or deleted accounts lose access immediately.
- **Events Management:** `eventCode` is normalized (trim + uppercase) and globally unique (including across soft-deleted events). `POST /api/events` initializes `availableSeats = totalSeats` and binds `createdById` from `req.user.id`. `PUT /api/events/:id` updates editable fields without altering seat capacity or historical bookings. `POST /api/events/:id/add-seats` atomically increments `totalSeats` and `availableSeats` inside a `FOR UPDATE` transaction. `DELETE /api/events/:id` sets `deletedAt` while keeping booking history intact.
- **Event Search:** `GET /api/events/search` combines `name`, `venue`, `category`, inclusive `startDate`/`endDate`, and inclusive `minPriceCents`/`maxPriceCents` with `AND` logic via parameterized Prisma ORM queries, always excluding past (`startsAt <= now`) and soft-deleted events.
- **Booking & Concurrency Strategy:** `bookTickets` runs in `prisma.$transaction` with `SELECT ... FROM "events" WHERE id = $1::uuid FOR UPDATE`, validates event existence, `deletedAt IS NULL`, `startsAt > now`, `availableSeats >= tickets`, and signed 32-bit integer bounds (`2147483647`), locks `ticketPriceCents` and `totalPriceCents = ticketPriceCents * tickets` into `bookings`, and decrements `availableSeats` atomically.
- **Owner-Only Cancellation:** `cancelBooking` locks `"bookings"` (`FOR UPDATE`) first, confirms `booking.userId === req.user.id` (`403` for other users and non-owner `ADMIN` accounts), checks `status === 'CONFIRMED'` (`409` if already cancelled), locks `"events"` (`FOR UPDATE`), verifies `startsAt > now`, marks `status = 'CANCELLED'` with `cancelledAt`, and increments `availableSeats` once.

## API Documentation

### Health & Authentication

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Verifies Express + PostgreSQL connectivity (`200` / `503`) |
| `POST` | `/api/auth/register` | Public | Registers a `USER` and returns safe user DTO + `HS256` JWT (`201`) |
| `POST` | `/api/auth/login` | Public | Authenticates email/password and returns safe user DTO + `HS256` JWT (`200`) |
| `GET` | `/api/auth/me` | Authenticated | Returns live database-backed user profile (`200`) |

### Event Management

All `/api/events` routes require `Authorization: Bearer <token>`; write/admin routes also enforce live `ADMIN` database role.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/events` | Authenticated | Lists upcoming (`startsAt > now`), active (`deletedAt IS NULL`) events ordered by `startsAt ASC, id ASC` |
| `GET` | `/api/events/search` | Authenticated | Filters upcoming active events (`name`, `venue`, `category`, `startDate`, `endDate`, `minPriceCents`, `maxPriceCents`) |
| `POST` | `/api/events` | `ADMIN` | Creates event (`availableSeats = totalSeats`, `createdById` from auth context) |
| `PUT` | `/api/events/:id` | `ADMIN` | Updates editable details without changing seat capacity or historical booking snapshots |
| `DELETE` | `/api/events/:id` | `ADMIN` | Soft-deletes event via `deletedAt` while keeping booking history & `eventCode` reservation |
| `POST` | `/api/events/:id/add-seats` | `ADMIN` | Atomically increments `totalSeats` and `availableSeats` by `seats` inside a `FOR UPDATE` transaction |

### Ticket Booking & Cancellation

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/events/:id/book` | Authenticated | Atomically books `tickets` (`>= 1`) inside a `FOR UPDATE` transaction with a price snapshot |
| `GET` | `/api/bookings/me` | Authenticated | Lists caller's `CONFIRMED` & `CANCELLED` bookings ordered by `bookedAt DESC, id ASC` |
| `POST` | `/api/bookings/:id/cancel` | Booking Owner | Owner-only (`NO ADMIN bypass`) transactional cancellation restoring `availableSeats` once |

#### Booking Request & Response Examples

- **Book tickets (`POST /api/events/:id/book`)**

  ```json
  { "tickets": 2 }
  ```

  Response (`201 Created`):

  ```json
  {
    "message": "Tickets booked successfully",
    "booking": {
      "id": "booking-uuid",
      "eventId": "event-uuid",
      "tickets": 2,
      "ticketPriceCents": 150000,
      "totalPriceCents": 300000,
      "status": "CONFIRMED",
      "bookedAt": "2026-12-10T18:40:00.000Z"
    }
  }
  ```

- **My bookings (`GET /api/bookings/me`)**

  ```json
  {
    "bookings": [
      {
        "id": "booking-uuid",
        "eventId": "event-uuid",
        "tickets": 2,
        "ticketPriceCents": 150000,
        "totalPriceCents": 300000,
        "bookedAt": "2026-12-10T18:40:00.000Z",
        "status": "CONFIRMED",
        "cancelledAt": null,
        "event": {
          "eventCode": "TECH2027",
          "name": "AI Conference",
          "venue": "Delhi",
          "category": "conference",
          "startsAt": "2027-03-15T09:00:00.000Z"
        }
      }
    ]
  }
  ```

- **Cancel booking (`POST /api/bookings/:id/cancel`)**

  ```json
  {
    "message": "Booking cancelled successfully",
    "booking": {
      "id": "booking-uuid",
      "eventId": "event-uuid",
      "tickets": 2,
      "ticketPriceCents": 150000,
      "totalPriceCents": 300000,
      "status": "CANCELLED",
      "bookedAt": "2026-12-10T18:40:00.000Z",
      "cancelledAt": "2026-12-10T18:50:00.000Z"
    }
  }
  ```

## Testing Commands

```powershell
# Backend tests (real PostgreSQL event_booking_test), typecheck, and build
npm --prefix backend test
npm --prefix backend run typecheck
npm --prefix backend run build

# Frontend tests (Vitest + React Testing Library in jsdom), typecheck, and Vite build
npm --prefix frontend test
npm --prefix frontend run typecheck
npm --prefix frontend run build

# Run full workspace suite
npm test
```

## Actual Test Report

Verified on **2026-12-12** (full report archived in [`reports/test-report.txt`](./reports/test-report.txt)):

- **Backend (`npm --prefix backend test`):** **137 tests passed** across **26 test files** (`0` failed, `0` skipped) against real PostgreSQL `event_booking_test`; `typecheck` and `build` exited `0`.
- **Frontend (`npm --prefix frontend test`):** **47 tests passed** across **14 test files** (`0` failed, `0` skipped); `typecheck` and `vite build` exited `0`.
- **Live Full-Stack E2E Integration:** Verified **10/10** live workflows on `2026-12-11` against running Express (`http://localhost:4000/api` + PostgreSQL `event_booking_test`) and Vite (`http://localhost:5173`).
- **Development Database Integrity:** `event_booking_dev` verified untouched (`0` users, `0` events, `0` bookings).

## Screenshots

Automated browser screenshot capture could not run in this environment because Playwright is not installed and Chrome DevTools remote debugging (`DevToolsActivePort`) was unavailable on the host. No fabricated or placeholder screenshots are included.

Manual capture instructions and startup steps are documented in [`screenshots/README.md`](./screenshots/README.md). Target relative files to populate before creating the submission bundle:

- [`screenshots/01-login.png`](./screenshots/01-login.png) — Login page *(pending manual capture)*
- [`screenshots/02-register.png`](./screenshots/02-register.png) — Registration page *(pending manual capture)*
- [`screenshots/03-events-dashboard.png`](./screenshots/03-events-dashboard.png) — Upcoming Events dashboard *(pending manual capture)*
- [`screenshots/04-event-search.png`](./screenshots/04-event-search.png) — Event search & combined filters *(pending manual capture)*
- [`screenshots/05-booking.png`](./screenshots/05-booking.png) — Ticket booking dialog *(pending manual capture)*
- [`screenshots/06-my-bookings.png`](./screenshots/06-my-bookings.png) — My Bookings & cancellation view *(pending manual capture)*
- [`screenshots/07-mobile-responsive.png`](./screenshots/07-mobile-responsive.png) — Mobile responsive (`375px`) view *(pending manual capture)*

## Technical Decisions and Challenges

- **Windows IPv6 Loopback Latency (`localhost` vs `127.0.0.1`):** Using `localhost` in PostgreSQL connection strings caused Windows IPv6 fallback timeouts; switching `.env` and `.env.test` to `127.0.0.1` eliminated startup delay.
- **Exact INR Minor-Unit Arithmetic:** Storing and multiplying prices as integer minor units (`ticketPriceCents`) avoids JavaScript IEEE-754 rounding drift; `rupeesToCents` parses decimal strings deterministically and `Intl.NumberFormat('en-IN')` formats currency.
- **Timezone-Consistent `datetime-local` Handling:** Dedicated helpers (`toDateTimeLocalValue` and `fromDateTimeLocalValue`) preserve exact instants between UTC ISO-8601 API timestamps and browser local inputs.
- **Deadlock-Free `FOR UPDATE` Lock Ordering:** `cancelBooking` locks `"bookings"` before `"events"` while `bookTickets` and `addSeats` lock only `"events"` without acquiring row locks on existing bookings, preventing circular lock dependencies and double seat restorations.
- **Single-DOM Responsive Admin Rows:** Rendering one responsive CSS-grid structure (`grid` → 12-column desktop row grid) ensures zero horizontal overflow on mobile and zero duplicate DOM elements for accessibility and testing.

## Optional Deployment Instructions

To deploy into a production environment:

1. **Provision PostgreSQL 16** and configure production environment variables on the backend host:
   - `NODE_ENV=production`
   - `PORT=4000` (or platform-assigned port)
   - `DATABASE_URL` (TLS-enabled PostgreSQL connection string)
   - `JWT_SECRET` (cryptographically random string >= 32 characters)
   - `JWT_EXPIRES_IN=1d`
   - `CORS_ORIGIN` (exact origin of the deployed frontend, e.g., `https://events.example.com`)
2. **Apply database migrations and run the compiled API server:**
   ```powershell
   npm --prefix backend ci
   npm --prefix backend run db:generate
   npx --prefix backend prisma migrate deploy
   npm --prefix backend run build
   npm --prefix backend start
   ```
3. **Verify backend readiness:** Probe `GET /api/health` (`200 OK`, `{ "status": "ok", "database": "connected" }`).
4. **Build and host the frontend static bundle:** Set `VITE_API_BASE_URL` to your deployed API base URL (e.g., `https://api.events.example.com/api`), run `npm --prefix frontend ci` and `npm --prefix frontend run build`, and serve `frontend/dist/` behind an HTTPS reverse proxy or static CDN configured with SPA fallback routing to `index.html`.

## Implementation Milestones

- [x] **Milestone 0:** Repository, Docker PostgreSQL dev/test setup, Prisma schema & initial migration, Express & Vite scaffolding, Vitest/Supertest setup
- [x] **Milestone 1:** Config validation, error handling, and health endpoint
- [x] **Milestone 2:** Authentication & DB-backed RBAC (`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`)
- [x] **Milestone 3:** Protected events CRUD, search/filtering, soft deletion & atomic seat management
- [x] **Milestone 4:** Transactional ticket booking, concurrency protection, booking history & owner-only cancellation
- [x] **Milestone 5 (completed in Milestone 4 Cycle 2):** Booking history (`GET /api/bookings/me`) & cancellation (`POST /api/bookings/:id/cancel`)
- [x] **Milestone 6:** Complete React + TypeScript + Tailwind frontend SPA, RTL tests & live API E2E verification
- [ ] **Milestone 7 (Pending Manual Export & Captures):** Manual browser screenshots into `screenshots/` + complete unedited ChatGPT & Antigravity conversation exports into `prompts/chatgpt/` & `prompts/antigravity/`

## My AI Usage

I used AI tools as pair-programming assistants under strict human-reviewed Red → Green → Refactor guardrails:

- **Tools Used:**
  - **Antigravity (Google Deepmind coding assistant):** Primary IDE/CLI engineering assistant used across Milestones 0–6 and the final submission audit to write tests first, verify RED failures, implement minimal backend/frontend layers, run TypeScript/build/PostgreSQL integration checks, and draft documentation.
  - **ChatGPT (if applicable in the candidate's assessment workflow):** External session location reserved in [`prompts/chatgpt/`](./prompts/chatgpt/) for any initial planning or prompt-engineering threads authored outside Antigravity.
- **Engineering Verification & Safeguards:**
  - Every generated database constraint, concurrency lock, validation schema, component contract, and test result was inspected and executed directly against real PostgreSQL (`event_booking_test`) and jsdom test runners before committing.
  - No test results, screenshots, or conversation exports were fabricated.
- **Reflection on Responsible AI Use:**
  - Using AI strictly inside **Red → Green → Refactor** cycles prevented speculative or untested code from entering the repository, because failing tests were demonstrated before implementation commits were written.
  - Critical security boundaries—especially DB-backed RBAC (never trusting stale JWT `ADMIN` claims), PostgreSQL `FOR UPDATE` row locking order, immutable booking price snapshots, minor-unit INR arithmetic, and `.env` isolation—were reviewed independently rather than accepted blindly.
  - Where automation had real environmental limits (unavailable Chrome DevTools for screenshots and inaccessible external ChatGPT logs), limitations were reported transparently rather than worked around with fake outputs.
- **Remaining Manual Export Requirement (`prompts/`):**
  - Complete, unedited original conversation histories must be exported into [`prompts/chatgpt/`](./prompts/chatgpt/) and [`prompts/antigravity/`](./prompts/antigravity/) before final submission (see [`prompts/README.md`](./prompts/README.md)). Until those export files are added, the unedited conversation history requirement remains pending manual export.
#   I n c u b y t e - A s s e s s m e n t  
 