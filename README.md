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

## Implementation Milestones

- [x] **Milestone 0:** Repository, Docker PostgreSQL dev/test setup, Prisma schema & initial migration, Express & Vite scaffolding, Vitest/Supertest setup
- [ ] **Milestone 1:** Config validation, error handling, and health endpoint
- [ ] **Milestone 2:** Authentication (`POST /api/auth/register`, `POST /api/auth/login`)
- [ ] **Milestone 3:** Protected events CRUD & search (`GET /api/events`, `GET /api/events/search`, `POST/PUT/DELETE /api/events`)
- [ ] **Milestone 4:** Transactional booking & concurrency control (`POST /api/events/:id/book`, `POST /api/events/:id/add-seats`)
- [ ] **Milestone 5:** Booking history & owner-only cancellation (`GET /api/bookings/me`, `POST /api/bookings/:id/cancel`)
- [ ] **Milestone 6:** Frontend UI with React Testing Library coverage
- [ ] **Milestone 7:** Final end-to-end verification, documentation, and prompt export polish

## My AI Usage

I am using an AI coding assistant as a pair programmer while enforcing strict engineering guardrails:
- **Milestone 0:** Used AI to inspect the empty workspace, check local runtime/Docker connectivity, and scaffold the repository layout, `docker-compose.yml`, Prisma schema with PostgreSQL `CHECK` constraints, TypeScript/Vitest/Supertest configuration, and React/Vite/Tailwind setup. All generated files, database schema rules, and verification results were reviewed directly before committing, and no database connectivity or test passes were claimed without running the actual commands.
- **Unedited Conversation Exports:** Full conversation exports are archived in [`prompts/`](./prompts/).
