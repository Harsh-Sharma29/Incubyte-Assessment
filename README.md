# Event Ticket Booking System

Incubyte technical assessment — full-stack Event Ticket Booking System built using strict **Red → Green → Refactor** Test-Driven Development (TDD).

## Tech Stack

- **Backend:** Node.js, Express.js, TypeScript, Zod, JWT, bcrypt
- **Database & ORM:** PostgreSQL (separate dev & test databases via Docker Compose), Prisma ORM
- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **Testing:** Vitest, Supertest, React Testing Library

## Repository Structure

```text
.
├── backend/         # Express API, clean architecture layers, Prisma schema & migrations
├── frontend/        # React + Vite + Tailwind CSS SPA
├── prompts/         # Complete, unedited AI conversation exports
├── docker-compose.yml
└── README.md
```

## Prerequisites

- Node.js 22+ & npm
- Docker Desktop (for isolated PostgreSQL development and test databases)

## Local Setup (Milestone 0 Scaffolding)

1. **Install dependencies**

   ```bash
   npm --prefix backend install
   npm --prefix frontend install
   ```

2. **Configure environment variables**

   ```bash
   cp backend/.env.example backend/.env
   cp backend/.env.test.example backend/.env.test
   ```

   Update `JWT_SECRET` and `ADMIN_SEED_*` values in `backend/.env` before running the dev server or admin seed. Never commit `.env` or `.env.test`.

3. **Start PostgreSQL (Dev & Test)**

   ```bash
   docker compose up -d
   ```

4. **Generate Prisma client & run migrations**

   ```bash
   npm --prefix backend run db:generate
   npm --prefix backend run db:migrate:deploy
   npm --prefix backend run db:migrate:test
   ```

5. **Seed the development ADMIN account (optional for dev)**

   Requires `ADMIN_SEED_NAME`, `ADMIN_SEED_EMAIL`, and `ADMIN_SEED_PASSWORD` (12+ chars) in `backend/.env`:

   ```bash
   npm --prefix backend run db:seed
   ```

## Running Tests

- Backend tests (requires running PostgreSQL test DB on port `5433` for DB integration suites):

  ```bash
  npm --prefix backend test
  npm --prefix backend run typecheck
  npm --prefix backend run build
  ```

- Targeted booking suites (validation, creation, history, cancellation & concurrency):

  ```bash
  npm --prefix backend test -- tests/unit/booking.validator.test.ts tests/unit/booking.cancel.validator.test.ts tests/integration/bookings.create.test.ts tests/integration/bookings.me.test.ts tests/integration/bookings.cancel.test.ts
  ```

- Frontend tests:

  ```bash
  npm run frontend:test
  ```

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

## Implementation Milestones

- [x] **Milestone 0:** Repository, Docker PostgreSQL dev/test setup, Prisma schema & initial migration, Express & Vite scaffolding, Vitest/Supertest setup
- [x] **Milestone 1:** Config validation, error handling, and health endpoint
- [x] **Milestone 2:** Authentication & DB-backed RBAC (`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`)
- [x] **Milestone 3:** Protected events CRUD, search/filtering, soft deletion & atomic seat management (`GET /api/events`, `GET /api/events/search`, `POST/PUT/DELETE /api/events`, `POST /api/events/:id/add-seats`)
- [x] **Milestone 4:** Transactional booking & concurrency control (`POST /api/events/:id/book` — Cycle 1)
- [x] **Milestone 5 (merged into Milestone 4 Cycle 2):** Booking history & owner-only cancellation (`GET /api/bookings/me`, `POST /api/bookings/:id/cancel`)
- [ ] **Milestone 6:** Frontend UI with React Testing Library coverage
- [ ] **Milestone 7:** Final end-to-end verification, documentation, and prompt export polish

## My AI Usage

I am using an AI coding assistant as a pair programmer while enforcing strict engineering guardrails:
- **Milestone 0:** Used AI to inspect the empty workspace, check local runtime/Docker connectivity, and scaffold the repository layout, `docker-compose.yml`, Prisma schema with PostgreSQL `CHECK` constraints, TypeScript/Vitest/Supertest configuration, and React/Vite/Tailwind setup. All generated files, database schema rules, and verification results were reviewed directly before committing, and no database connectivity or test passes were claimed without running the actual commands.
- **Milestone 1:** Used AI in strict Red → Green → Refactor cycles to build Zod environment validation, custom `AppError` subclasses, centralized Express error handling (`ZodError`, Prisma `P2002`/`P2025`, sanitized 500s), and `/api/health` with bounded timeout; diagnosed and fixed Windows loopback IPv6 latency (`localhost` vs `127.0.0.1`) during integration testing.
- **Milestone 2:** Used AI across three separate TDD cycles (`test(...)` followed by `feat(...)`) for user registration (bcrypt 12, 72-byte UTF-8 check, `P2002` concurrency, strict schema blocking role injection), login & `HS256` JWT verification, and DB-backed `authenticate` + `authorizeRole` middleware with `GET /api/auth/me`.
- **Milestone 3:** Used AI across three separate TDD cycles (`test(...)` followed by `feat(...)`) for Event CRUD (`POST/GET/PUT/DELETE /api/events`), multi-filter parameterized search (`GET /api/events/search`), and concurrency-safe atomic `POST /api/events/:id/add-seats` using PostgreSQL `SELECT ... FOR UPDATE` transactions.
- **Milestone 4:** Used AI across two full Red → Green → Refactor TDD cycles (`test(bookings)` commits separated from `feat(bookings)` commits) for transactional ticket booking (`POST /api/events/:id/book` with `FOR UPDATE` row locking, `INT4`/safe-integer overflow guards, and price snapshots) plus booking history (`GET /api/bookings/me`) and owner-only transactional cancellation (`POST /api/bookings/:id/cancel` with no `ADMIN` bypass and concurrent `Booking`/`Event` row locking). Every concurrency test ran against the real PostgreSQL test database (`event_booking_test`).
- **Unedited Conversation Exports:** Full conversation exports are archived in [`prompts/`](./prompts/).
