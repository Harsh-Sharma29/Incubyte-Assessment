# Event Ticket Booking System

Incubyte technical assessment — full-stack Event Ticket Booking System built using strict **Red → Green → Refactor** Test-Driven Development (TDD). It pairs a layered Express + PostgreSQL + Prisma REST API with a responsive React + TypeScript + Vite + Tailwind CSS single-page application featuring concurrency-safe seat reservations, INR minor-unit formatting, price snapshot preservation, owner-only cancellations, and database-backed role-based access control.

## Tech Stack

- **Backend:** Node.js, Express.js, TypeScript, Zod, JWT (`HS256`), bcrypt (cost factor 12)
- **Database & ORM:** PostgreSQL 16 (isolated dev & test databases via Docker Compose), Prisma ORM (`SELECT ... FOR UPDATE` row locking & SQL `CHECK` constraints)
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router v6
- **Testing:** Vitest, Supertest, React Testing Library, `@testing-library/user-event`, jsdom

## Architecture Overview

### Backend Architecture (`backend/src/`)

Clean layered separation where HTTP parsing/status codes stay thin and business rules + transactions live in services:

- **`config/`**: Zod-validated environment configuration (`env.ts`)
- **`database/`**: Singleton Prisma PostgreSQL client and graceful disconnect (`prisma.ts`)
- **`validators/`**: Strict Zod schemas for auth, events, search filters, seat management, and bookings
- **`middleware/`**: Database-backed `authenticate`, `authorizeRole`, Zod `validateBody`/`validateParams`/`validateQuery`, and centralized `errorHandler` / `notFoundHandler`
- **`services/`**: Auth (`auth.service.ts`), events/search/atomic seats (`event.service.ts`), transactional booking & owner-only cancellation (`booking.service.ts`), health check (`health.service.ts`)
- **`controllers/` & `routes/`**: Express routers wired in `app.ts`, server lifecycle in `server.ts`

### Frontend Architecture (`frontend/src/`)

Modular SPA organized cleanly by concern:

- **`api/`**: Centralized HTTP `apiRequest` client (`client.ts` with `VITE_API_BASE_URL`, Bearer auth injection, normalized `ApiClientError` across 400/401/403/404/409, and 401 session invalidation), plus `auth.api.ts`, `events.api.ts`, `bookings.api.ts`
- **`context/` & `hooks/`**: `AuthContext` + `useAuth` (restores session from `sessionStorage` via `GET /api/auth/me` on refresh without flashing protected views), plus `ToastContext` + `useToast`
- **`routes/`**: `ProtectedRoute` and `AdminRoute` route guards (frontend UX guards complementing authoritative backend RBAC)
- **`utils/format.ts`**: Exact INR formatting via `Intl.NumberFormat('en-IN')`, float-safe rupee-to-cents conversion, minor-unit arithmetic, local/UTC `datetime-local` round-tripping, and UTF-8 byte checks
- **`components/`**:
  - `layout/`: `Navbar`, `Sidebar`, `Footer`, `AppLayout`
  - `ui/`: `Button`, `Input`, `Modal`, `Loader`, `SkeletonCardGrid`, `EmptyState`, `ErrorMessage`
  - `events/`: `EventCard`, `EventFilters`, `BookingModal`, `EventForm`
  - `bookings/`: `BookingCard`
- **`pages/`**: `LoginPage`, `RegisterPage`, `EventsPage`, `MyBookingsPage`, `AdminEventsPage`, `NotFoundPage`

## Repository Structure

```text
.
├── backend/         # Express API, layered services, Prisma schema & migrations, Vitest + Supertest suites
├── frontend/        # React + TypeScript + Vite + Tailwind CSS SPA + RTL unit/component suites
├── prompts/         # Complete, unedited AI conversation exports
├── docker-compose.yml
├── package.json     # Workspace root helper scripts
└── README.md
```

## Prerequisites

- Node.js 22+ & npm
- Docker Desktop (for isolated PostgreSQL development and test databases)

## Environment Variables

Copy the tracked `.env.example` templates before running locally (never commit `.env` or `.env.test` files):

```bash
cp backend/.env.example backend/.env
cp backend/.env.test.example backend/.env.test
cp frontend/.env.example frontend/.env
```

- **`backend/.env`**:
  - `NODE_ENV` (`development` | `test` | `production`)
  - `PORT` (`4000`)
  - `DATABASE_URL` (`postgresql://postgres:postgres@127.0.0.1:5432/event_booking_dev?schema=public`)
  - `JWT_SECRET` (minimum 32 characters)
  - `JWT_EXPIRES_IN` (`1d`)
  - `CORS_ORIGIN` (`http://localhost:5173`)
  - `ADMIN_SEED_NAME`, `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD` (12+ chars, used only by `db:seed`)
- **`backend/.env.test`**:
  - Isolated test configuration targeting `event_booking_test` on `127.0.0.1:5433`
- **`frontend/.env`**:
  - `VITE_API_BASE_URL` (`http://localhost:4000/api`)

## Setup & Running Locally

### 1. Install Dependencies

```bash
npm --prefix backend install
npm --prefix frontend install
```

### 2. Database Setup (PostgreSQL via Docker Compose)

Start both PostgreSQL containers (`127.0.0.1:5432` dev and `127.0.0.1:5433` test):

```bash
docker compose up -d
npm --prefix backend run db:generate
npm --prefix backend run db:migrate:deploy
npm --prefix backend run db:migrate:test
```

Optional development admin account seed (requires `ADMIN_SEED_*` in `backend/.env`):

```bash
npm --prefix backend run db:seed
```

### 3. Run Both Applications

Open two terminals from the repository root:

```bash
# Terminal 1 — Backend API (http://localhost:4000)
npm run backend:dev

# Terminal 2 — Frontend Vite SPA (http://localhost:5173)
npm run frontend:dev
```

For production builds:

```bash
npm --prefix backend run build
npm --prefix frontend run build
```

## Authentication, Authorization & Application Features

- **Authentication & Session Handling:**
  - Public registration (`POST /api/auth/register`) always creates a `USER` account and enforces a minimum 8-character, non-whitespace, max 72 UTF-8 byte password policy (`bcrypt` cost 12).
  - Login (`POST /api/auth/login`) normalizes email (trim + lowercase) and signs an `HS256` JWT.
  - On the frontend, the JWT is stored in `sessionStorage`, never alongside passwords. Page reloads invoke `GET /api/auth/me` via `AuthContext` before rendering protected screens, and any `401` API response automatically clears invalid session state.
  - Backend middleware (`authenticate` + `authorizeRole`) always verifies the user's current role from PostgreSQL rather than trusting stale JWT role claims alone.
- **Upcoming Events & Server-Side Search (`/events`):**
  - Displays upcoming, non-deleted events with INR pricing (`Intl.NumberFormat('en-IN')`), local schedule formatting, seat counts, and availability badges (`Available`, `Low Seats`, `Sold Out`, `Event Started`), loading skeletons, empty states, and retryable error banners.
  - Multi-filter search (`name`, `venue`, `category`, `startDate`, `endDate`, `minPriceCents`, `maxPriceCents`) converts user rupee inputs cleanly into integer cents, highlights active filters, and resets back to `/api/events`.
- **Transactional Ticket Booking (`BookingModal`):**
  - Enforces positive integer ticket selection bounded by current availability, computes totals in minor units, prevents duplicate submissions while requests are in flight, handles `409 INSUFFICIENT_SEATS`, and refreshes event availability after booking.
- **Booking History & Owner-Only Cancellation (`/bookings`):**
  - Lists both `CONFIRMED` and `CANCELLED` reservations (`bookedAt DESC, id ASC`), preserving historical event metadata (even after soft deletion) and unit/total price snapshots.
  - Displays **Cancel Booking** strictly for upcoming `CONFIRMED` bookings, asks for confirmation in a modal, updates status atomically, and surfaces `BOOKING_ALREADY_CANCELLED` or `EVENT_ALREADY_STARTED` conflicts cleanly.
- **Admin Event Management (`/admin/events`):**
  - Guarded by `AdminRoute` (`403` view for non-admins) and backed by DB-backed `ADMIN` middleware.
  - Supports creating events (converting rupee inputs to `ticketPriceCents`, initializing `availableSeats = totalSeats`), editing details without mutating capacity, atomically adding seats (`POST /api/events/:id/add-seats`), and soft-deleting events (`DELETE /api/events/:id`) with confirmation while preserving historical bookings.

## API Endpoints Implemented

### Health & Authentication

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Verifies Express + PostgreSQL connectivity (`200` / `503`) |
| `POST` | `/api/auth/register` | Public | Registers a `USER` (bcrypt cost 12, password 8 chars min & 72 UTF-8 bytes max) and returns JWT |
| `POST` | `/api/auth/login` | Public | Authenticates user credentials and returns user DTO + `HS256` JWT |
| `GET` | `/api/auth/me` | Authenticated | Returns live database-backed user profile |

### Event Management

All `/api/events` routes require a valid `Authorization: Bearer <token>` header; write/admin endpoints also enforce the user's current database role (`ADMIN`).

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/events` | Authenticated | Lists active (`deletedAt IS NULL`), upcoming (`startsAt > now`) events ordered by `startsAt ASC, id ASC` |
| `GET` | `/api/events/search` | Authenticated | Filters upcoming active events using combined `AND` query params (`name`, `venue`, `category`, `startDate`, `endDate`, `minPriceCents`, `maxPriceCents`) |
| `POST` | `/api/events` | `ADMIN` | Creates an event (`eventCode` normalized trim + uppercase, `availableSeats = totalSeats`, `createdById` from auth context) |
| `PUT` | `/api/events/:id` | `ADMIN` | Updates editable details (`eventCode`, `name`, `venue`, `category`, `startsAt`, `ticketPriceCents`) without altering seats or historical booking snapshots |
| `DELETE` | `/api/events/:id` | `ADMIN` | Soft-deletes an event via `deletedAt`, preserving historical bookings and keeping `eventCode` reserved globally |
| `POST` | `/api/events/:id/add-seats` | `ADMIN` | Atomically increments `totalSeats` and `availableSeats` by `seats` inside a `FOR UPDATE` PostgreSQL transaction |

### Ticket Booking & Cancellation

All booking routes require a valid `Authorization: Bearer <token>` header and enforce database-backed identity and transaction guarantees.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/events/:id/book` | Authenticated | Atomically books `tickets` (`>= 1`) inside a `FOR UPDATE` PostgreSQL transaction with a locked ticket price snapshot |
| `GET` | `/api/bookings/me` | Authenticated | Returns the caller's confirmed and cancelled bookings ordered by `bookedAt DESC, id ASC`, preserving snapshots and soft-deleted event metadata |
| `POST` | `/api/bookings/:id/cancel` | Booking Owner | Owner-only (`NO ADMIN bypass`) transactional cancellation before event start, restoring `availableSeats` once |

#### Request & Response Examples

- **Book tickets (`POST /api/events/:id/book`)**

  Request:
  ```json
  {
    "tickets": 2
  }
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

  Response (`200 OK`):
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

  Response (`200 OK`):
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

#### Booking, Concurrency, Cancellation & Snapshot Rules

- **Booking validation & business rules:**
  - `tickets` must be a positive integer (`>= 1` up to available capacity and PostgreSQL `INT4` numeric limits); client-supplied `userId`, `ticketPriceCents`, or unexpected fields are rejected.
  - Nonexistent or soft-deleted (`deletedAt IS NOT NULL`) events return `404`.
  - Past or already-started (`startsAt <= now`) events return `409` (`EVENT_ALREADY_STARTED`).
  - Zero available seats or `tickets > availableSeats` returns `409` (`INSUFFICIENT_SEATS`).
  - Failed or overflow (`totalPriceCents > 2147483647`) bookings roll back with zero seat deduction.
- **Transaction & row-level concurrency strategy:**
  - `bookTickets` wraps execution in `prisma.$transaction`, acquires `SELECT ... FROM "events" WHERE id = $1::uuid FOR UPDATE`, checks capacity/state under the lock, decrements `availableSeats`, and inserts the `Booking` row atomically so parallel booking requests never oversell (`0 <= availableSeats <= totalSeats`).
  - `cancelBooking` locks the target `"bookings"` row (`FOR UPDATE`) first and then locks the associated `"events"` row (`FOR UPDATE`), preventing lost seat updates, double-restorations (`[200, 409]` on simultaneous cancel calls), and lock-order deadlocks alongside concurrent booking or admin `add-seats` operations.
- **Owner-only cancellation rules:**
  - Only the original `booking.userId` may cancel (`403` for other `USER` accounts and no `ADMIN` ownership bypass).
  - Only `CONFIRMED` bookings before `event.startsAt` may be cancelled (`409` if already `CANCELLED` or event already started).
  - Cancelled rows remain persisted (`status = CANCELLED`, `cancelledAt` recorded), restoring `availableSeats` by `booking.tickets` once.
- **Price snapshots & historical preservation:**
  - Each booking stores `ticketPriceCents` and `totalPriceCents` read directly from the locked `Event` row at booking time. Subsequent admin `PUT /api/events/:id` price edits or `DELETE /api/events/:id` soft deletions never alter historical booking amounts or user booking history.

## Running Tests & Verification

### Commands

```bash
# Backend unit + PostgreSQL integration suite (requires postgres_test on port 5433)
npm --prefix backend test
npm --prefix backend run typecheck
npm --prefix backend run build

# Frontend Vitest + React Testing Library suite
npm --prefix frontend test
npm --prefix frontend run typecheck
npm --prefix frontend run build

# Full workspace suite
npm test
```

### Verified Test Report

- **Backend (`npm --prefix backend test`):** **137 tests passed** across **26 test files** (0 failed, 0 skipped), verified against PostgreSQL `event_booking_test` including concurrent booking races (`Promise.all`), simultaneous cancellation protection, concurrent `add-seats`, database-backed RBAC demotion tests, and SQL `CHECK` constraint preservation. `typecheck` and `build` pass cleanly.
- **Frontend (`npm --prefix frontend test`):** **47 tests passed** across **14 test files** (0 failed, 0 skipped), covering the API client, `AuthContext` session restoration, `LoginPage`, `RegisterPage`, `ProtectedRoute`/`AdminRoute`, `EventFilters`, `EventsPage`, `BookingModal`, `MyBookingsPage`, `EventForm`, `AdminEventsPage`, and `format` utilities. `typecheck` and Vite `build` pass cleanly.
- **Live End-to-End Integration Check:** Verified all 10 live workflows (`register`, USER 403 block on admin routes, ADMIN login, event creation/update/add-seats, upcoming listing, search filtering, ticket booking, My Bookings cancellation & seat restoration, and soft deletion exclusion) against running Express (`:4000`) + PostgreSQL (`event_booking_test`) + Vite (`:5173`) servers.

## Challenges & Technical Decisions

- **Windows IPv6 Loopback Delay (`localhost` vs `127.0.0.1`):** Connecting Prisma to `localhost` on Windows caused intermittent connection latency before falling back to IPv4. Configuring `127.0.0.1` in `.env` / `.env.test` reduced query latency reliably.
- **Zero-Drift INR Currency Arithmetic:** Storing and multiplying prices strictly as integer minor units (`ticketPriceCents`) avoids JavaScript floating-point precision loss (e.g., `19.99 * 100`), while `rupeesToCents` parses decimal strings deterministically and `Intl.NumberFormat('en-IN')` formats currency consistently.
- **Timezone Round-Tripping for `datetime-local`:** Naive `.slice(0, 16)` truncates UTC `Z` timestamps incorrectly into local inputs. `toDateTimeLocalValue` and `fromDateTimeLocalValue` preserve exact instants across edit forms and ISO-8601 backend validation.
- **Consistent Row Lock Ordering:** `cancelBooking` acquires `FOR UPDATE` on `"bookings"` before `"events"` while `bookTickets` and `addSeats` lock `"events"` without touching existing bookings, preventing deadlocks and duplicate seat restoration under concurrency.

## Screenshots

Automated Chrome DevTools capture could not attach because Chrome remote debugging (`DevToolsActivePort`) was unavailable in this environment, so no screenshots are committed or fabricated. Once running locally (`npm run backend:dev` and `npm run frontend:dev`), capture genuine screenshots from these implemented views:

1. `/login` — Sign-in card with password toggle and validation
2. `/register` — Account creation form
3. `/events` — Upcoming Events dashboard with active search filters and INR cards
4. `/events` (Modal) — Reserve Event Tickets dialog showing minor-unit total calculation
5. `/bookings` — My Bookings history (`CONFIRMED` and `CANCELLED` badges, price snapshots, and Cancel modal)
6. `/admin/events` — Admin Event Management dashboard (create/edit, add seats, soft-delete confirmation)
7. Mobile responsive viewport (`375px`) — Collapsed hamburger menu and single-column cards

## Implementation Milestones

- [x] **Milestone 0:** Repository, Docker PostgreSQL dev/test setup, Prisma schema & initial migration, Express & Vite scaffolding, Vitest/Supertest setup
- [x] **Milestone 1:** Config validation, error handling, and health endpoint
- [x] **Milestone 2:** Authentication & DB-backed RBAC (`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`)
- [x] **Milestone 3:** Protected events CRUD, search/filtering, soft deletion & atomic seat management (`GET /api/events`, `GET /api/events/search`, `POST/PUT/DELETE /api/events`, `POST /api/events/:id/add-seats`)
- [x] **Milestone 4:** Transactional booking & concurrency control (`POST /api/events/:id/book` — Cycle 1)
- [x] **Milestone 5 (merged into Milestone 4 Cycle 2):** Booking history & owner-only cancellation (`GET /api/bookings/me`, `POST /api/bookings/:id/cancel`)
- [x] **Milestone 6:** Complete React + TypeScript + Tailwind frontend SPA with Vitest + React Testing Library coverage and live API E2E verification
- [ ] **Milestone 7:** Optional screenshot captures in local browser and final prompt export archival check

## My AI Usage

I am using an AI coding assistant as a pair programmer while enforcing strict engineering guardrails:
- **Milestone 0:** Used AI to inspect the empty workspace, check local runtime/Docker connectivity, and scaffold the repository layout, `docker-compose.yml`, Prisma schema with PostgreSQL `CHECK` constraints, TypeScript/Vitest/Supertest configuration, and React/Vite/Tailwind setup. All generated files, database schema rules, and verification results were reviewed directly before committing, and no database connectivity or test passes were claimed without running the actual commands.
- **Milestone 1:** Used AI in strict Red → Green → Refactor cycles to build Zod environment validation, custom `AppError` subclasses, centralized Express error handling (`ZodError`, Prisma `P2002`/`P2025`, sanitized 500s), and `/api/health` with bounded timeout; diagnosed and fixed Windows loopback IPv6 latency (`localhost` vs `127.0.0.1`) during integration testing.
- **Milestone 2:** Used AI across three separate TDD cycles (`test(...)` followed by `feat(...)`) for user registration (bcrypt 12, 72-byte UTF-8 check, `P2002` concurrency, strict schema blocking role injection), login & `HS256` JWT verification, and DB-backed `authenticate` + `authorizeRole` middleware with `GET /api/auth/me`.
- **Milestone 3:** Used AI across three separate TDD cycles (`test(...)` followed by `feat(...)`) for Event CRUD (`POST/GET/PUT/DELETE /api/events`), multi-filter parameterized search (`GET /api/events/search`), and concurrency-safe atomic `POST /api/events/:id/add-seats` using PostgreSQL `SELECT ... FOR UPDATE` transactions.
- **Milestone 4:** Used AI across two full Red → Green → Refactor TDD cycles (`test(bookings)` commits separated from `feat(bookings)` commits) for transactional ticket booking (`POST /api/events/:id/book` with `FOR UPDATE` row locking, `INT4`/safe-integer overflow guards, and price snapshots) plus booking history (`GET /api/bookings/me`) and owner-only transactional cancellation (`POST /api/bookings/:id/cancel` with no `ADMIN` bypass and concurrent `Booking`/`Event` row locking). Every concurrency test ran against the real PostgreSQL test database (`event_booking_test`).
- **Frontend Implementation (Milestone 6):** Used AI across four Red → Green → Refactor TDD cycles (`test(frontend)` commits separated from `feat(frontend)` commits) to build the centralized API client, `AuthContext` (`sessionStorage` + `/api/auth/me` restore), `ProtectedRoute`/`AdminRoute` guards, Events dashboard & rupee-to-cents search filters, minor-unit booking modal with duplicate-submission protection, `MyBookingsPage` owner cancellation UI, and the Admin Event Management console, verified against live Express + PostgreSQL (`event_booking_test`) and Vite servers without altering `event_booking_dev`.
- **Unedited Conversation Exports:** Full conversation exports are archived in [`prompts/`](./prompts/).
