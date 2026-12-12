# Application Screenshots (Manual Capture Required)

Automated headless screenshot capture was unavailable in this environment (`playwright` is not installed and Chrome DevTools remote debugging `DevToolsActivePort` was not active on the host). No placeholder or synthetic screenshots are committed.

Follow the steps below to launch the application locally in **Windows PowerShell** and capture genuine screenshots of the running UI into this directory.

## Local Startup Commands (Windows PowerShell)

1. **Ensure PostgreSQL development container is running and migrated:**

   ```powershell
   docker compose up -d --wait
   npm --prefix backend run db:generate
   npm --prefix backend run db:migrate:deploy
   ```

2. **Configure environment files if not already created:**

   ```powershell
   Copy-Item backend\.env.example backend\.env -Force
   Copy-Item frontend\.env.example frontend\.env -Force
   ```

   Update `JWT_SECRET`, `ADMIN_SEED_NAME`, `ADMIN_SEED_EMAIL`, and `ADMIN_SEED_PASSWORD` (12+ chars) in `backend\.env`.

3. **Seed a development ADMIN account:**

   ```powershell
   npm --prefix backend run db:seed
   ```

4. **Start the backend and frontend servers in separate terminals:**

   ```powershell
   # Terminal 1 (http://localhost:4000)
   npm run backend:dev

   # Terminal 2 (http://localhost:5173)
   npm run frontend:dev
   ```

## Required Pages & States to Capture

Open `http://localhost:5173` in a browser and save screenshots inside `screenshots/`:

1. `01-login.png` — `/login` Sign-in page (including password toggle/validation state if helpful)
2. `02-register.png` — `/register` User registration page
3. `03-events-dashboard.png` — `/events` Upcoming Events dashboard showing INR cards and active search filters
4. `04-booking-modal.png` — `/events` "Reserve Event Tickets" modal showing ticket count selector and minor-unit total price
5. `05-my-bookings.png` — `/bookings` Booking History showing `CONFIRMED` & `CANCELLED` cards, price snapshots, and Cancel confirmation dialog
6. `06-admin-events.png` — `/admin/events` Admin Event Management dashboard (with Create/Edit modal or Add Seats action)
7. `07-mobile-responsive.png` — Mobile viewport (`375x812`) on `/events` showing responsive layout with no horizontal overflow
