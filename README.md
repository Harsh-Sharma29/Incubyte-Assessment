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
  npm run backend:test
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

## Implementation Milestones

- [x] **Milestone 0:** Repository, Docker PostgreSQL dev/test setup, Prisma schema & initial migration, Express & Vite scaffolding, Vitest/Supertest setup
- [x] **Milestone 1:** Config validation, error handling, and health endpoint
- [x] **Milestone 2:** Authentication & DB-backed RBAC (`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`)
- [x] **Milestone 3:** Protected events CRUD, search/filtering, soft deletion & atomic seat management (`GET /api/events`, `GET /api/events/search`, `POST/PUT/DELETE /api/events`, `POST /api/events/:id/add-seats`)
- [ ] **Milestone 4:** Transactional booking & concurrency control (`POST /api/events/:id/book`)
- [ ] **Milestone 5:** Booking history & owner-only cancellation (`GET /api/bookings/me`, `POST /api/bookings/:id/cancel`)
- [ ] **Milestone 6:** Frontend UI with React Testing Library coverage
- [ ] **Milestone 7:** Final end-to-end verification, documentation, and prompt export polish

## My AI Usage

I am using an AI coding assistant as a pair programmer while enforcing strict engineering guardrails:
- **Milestone 0:** Used AI to inspect the empty workspace, check local runtime/Docker connectivity, and scaffold the repository layout, `docker-compose.yml`, Prisma schema with PostgreSQL `CHECK` constraints, TypeScript/Vitest/Supertest configuration, and React/Vite/Tailwind setup. All generated files, database schema rules, and verification results were reviewed directly before committing, and no database connectivity or test passes were claimed without running the actual commands.
- **Milestone 1:** Used AI in strict Red → Green → Refactor cycles to build Zod environment validation, custom `AppError` subclasses, centralized Express error handling (`ZodError`, Prisma `P2002`/`P2025`, sanitized 500s), and `/api/health` with bounded timeout; diagnosed and fixed Windows loopback IPv6 latency (`localhost` vs `127.0.0.1`) during integration testing.
- **Milestone 2:** Used AI across three separate TDD cycles (`test(...)` followed by `feat(...)`) for user registration (bcrypt 12, 72-byte UTF-8 check, `P2002` concurrency, strict schema blocking role injection), login & `HS256` JWT verification, and DB-backed `authenticate` + `authorizeRole` middleware with `GET /api/auth/me`.
- **Milestone 3:** Used AI across three separate TDD cycles (`test(...)` followed by `feat(...)`) for Event CRUD (`POST/GET/PUT/DELETE /api/events`), multi-filter parameterized search (`GET /api/events/search`), and concurrency-safe atomic `POST /api/events/:id/add-seats` using PostgreSQL `SELECT ... FOR UPDATE` transactions.
- **Unedited Conversation Exports:** Full conversation exports are archived in [`prompts/`](./prompts/).
