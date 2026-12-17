# ShifaCare Clinic — Medical Clinic Management System

Project 06 of a 10-website full-stack portfolio. A complete clinic platform: departments,
doctor profiles with real weekly availability, online appointment booking with
double-booking protection, patient accounts and dashboards, and a full admin panel —
running entirely on **free** services (Cloudflare Pages + Workers + D1 free tiers).
No paid APIs, no credit card, no paid templates.

> Status: **live on free Cloudflare tiers.**
> - Website: https://shifacare-clinic.pages.dev
> - API: https://shifacare-api.aq043518.workers.dev/api/health
> - Repository: `shifacare-medical-clinic` — creation attempted 2026-12-16 via the GitHub
>   connector and blocked with `403 Resource not accessible by integration` (the Muse
>   GitHub App needs "All repositories" access selected by the account owner). Code is
>   ready to push as a snapshot once access is granted; not yet on GitHub.

> ⚠️ **Demo only.** Every doctor, patient and appointment is fictional seed data.
> This is not a real medical service and must not be used for real patient records
> or emergencies (in Pakistan, call 1122).

## Demo accounts (seed data, local/demo only)

| Role    | Email                    | Password    |
|---------|--------------------------|-------------|
| Admin   | admin@shifacare.demo     | Admin@123   |
| Patient | patient@shifacare.demo   | Patient@123 |

Change these before any real deployment. Admin: log in, then open `/admin`.
Patient: log in, then open `/dashboard` or `/book`.

## Architecture

```
Browser (React SPA, Cloudflare Pages)
        │  fetch /api/*  (Bearer JWT)
        ▼
Cloudflare Worker (Hono, TypeScript REST API)
        │  parameterized SQL only
        ▼
Cloudflare D1 (SQLite) — users, departments, doctors, doctor_availability,
                         appointments, contact_inquiries, activity_log
```

- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS v4 + Lucide icons, React Router.
  Clean clinical teal/white identity, responsive, SEO + Open Graph meta.
- **Backend:** Cloudflare Workers + Hono. REST endpoints under `/api/*`.
- **Database:** Cloudflare D1 (SQLite) with versioned migrations and seed data.
- **Auth:** PBKDF2-SHA256 password hashing (100k iterations, per-user salt, WebCrypto),
  HMAC-SHA256 signed JWTs, role-based access control (`admin` / `patient`),
  server-side authorization on every protected endpoint, input validation, rate limiting
  on auth/contact endpoints, security headers. localStorage holds only the auth token.
- **Booking integrity:** slots are generated from each doctor's weekly availability;
  a partial unique index (`doctor + date + slot WHERE status != 'cancelled'`) plus
  server-side checks make double-booking impossible — a cancelled slot frees up again.
- **Images:** royalty-free Unsplash direct URLs with graceful initials fallback.

## Folder structure

```
project-06-medical-clinic/
├── frontend/                  # React + TypeScript + Vite + Tailwind
│   ├── src/
│   │   ├── components/        # Layout (nav/footer), Doctor/Department cards, UI kit
│   │   ├── context/           # Auth + toast provider
│   │   ├── lib/               # API client, types, formatting
│   │   └── pages/             # Home/Departments/Doctors/Detail/Contact,
│   │                          # Login/Register, Book, Dashboard, Admin
│   ├── index.html             # SEO + Open Graph meta
│   └── vite.config.ts         # /api proxy to local Worker
├── worker/                    # Cloudflare Worker API (Hono)
│   ├── src/index.ts           # All REST endpoints, auth, RBAC, slot logic
│   └── wrangler.toml          # Worker + D1 binding config
├── migrations/0001_init.sql   # Database schema (tables, FKs, indexes)
├── db/seed.sql                # 6 departments, 8 doctors, demo users, appointments
├── tests/api.test.mjs         # 56 automated API checks
├── evidence/                  # Verification screenshots (desktop + mobile)
├── .env.example / worker/.dev.vars.example
└── package.json               # Convenience scripts
```

## Run locally (no Cloudflare account needed)

Requires Node.js 18+.

```bash
# 1. Install dependencies
cd worker && npm install
cd ../frontend && npm install
cd ..

# 2. Create the local D1 database and seed demo data
npm run db:migrate:local
npm run db:seed:local

# 3. Start the API (terminal 1) — http://127.0.0.1:8787
npm run dev:api

# 4. Start the frontend (terminal 2) — http://127.0.0.1:5173
npm run dev:web

# 5. (Optional) Run the automated API tests against the local Worker
npm run test:api
```

Open http://127.0.0.1:5173 and log in with a demo account above.
Local D1 data lives in `worker/.wrangler/state/` (git-ignored).

## Features

**Public**
- Clinic homepage with doctor search, live stats (doctors/departments/patients/visits),
  department cards, top-rated doctors, how-booking-works
- Departments listing + detail pages (search, pagination, doctors per department)
- Doctor directory: search, filter by department / available day / max fee,
  sort by rating, fee, experience, name — all with pagination
- Doctor profiles: qualification, experience, fee, room, weekly timings table, related doctors
- Contact form stored in the database (with emergency disclaimer)

**Patients**
- Register (phone, gender, date of birth, blood group, address) / login / logout
- Book appointments: department → doctor → date → **real free slots only** → reason;
  booked slots are shown disabled; off-days and outside-hours slots are rejected
- Dashboard: upcoming/total/completed/cancelled stats, next-appointment banner,
  searchable/filterable appointment history, free cancellation, profile editing

**Admin**
- Overview: patient/doctor/department counts, today's appointments, pending/confirmed/
  completed, new inquiries, appointments-by-department chart, upcoming list, activity log
- Doctors CRUD with weekly availability editor (per-day hours, 30-minute slots)
- Departments CRUD
- Patients: search, appointment counts, activate/deactivate
- Appointments: search/filter/sort/pagination, create for a patient, status workflow
  (pending → confirmed → completed / cancelled), delete
- Contact inquiries: search, filter, status workflow (new/contacted/closed), delete

## API summary

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` · `/api/auth/login` · `/api/auth/logout` | Public / user |
| GET/PATCH | `/api/auth/me` | User |
| GET | `/api/health` · `/api/meta` | Public |
| GET | `/api/departments` (search/pagination) · `/api/departments/:slug` | Public |
| GET | `/api/doctors` (search/filter/sort/pagination) · `/api/doctors/:slug` | Public |
| GET | `/api/doctors/:id/slots?date=YYYY-MM-DD` | Public |
| POST | `/api/appointments` (slot-validated booking) | Patient |
| GET | `/api/me/appointments` · `/api/me/stats` | Patient |
| PATCH | `/api/appointments/:id/cancel` | Owner / Admin |
| POST | `/api/contact` | Public |
| GET | `/api/admin/stats` | Admin |
| GET/POST/PUT/DELETE | `/api/admin/doctors[/:id]`, `/api/admin/departments[/:id]` | Admin |
| GET/PATCH | `/api/admin/patients[/:id]` | Admin |
| GET/POST/PUT/DELETE | `/api/admin/appointments[/:id]` + `PATCH /:id/status` | Admin |
| GET/PATCH/DELETE | `/api/admin/inquiries[/:id]` | Admin |

## Deploy free on Cloudflare (Pages + Workers + D1)

All steps use the free tier; no credit card is required for Pages/Workers/D1 free plans.

1. Create a free account at https://dash.cloudflare.com and install Wrangler: `npm i -g wrangler`, then `wrangler login`.
2. Create the database: `cd worker && npx wrangler d1 create shifacare-db`.
   Copy the printed `database_id` into `worker/wrangler.toml`.
3. Apply schema + seed to the remote DB:
   `npx wrangler d1 migrations apply shifacare-db --remote`
   `npx wrangler d1 execute shifacare-db --remote --file=../db/seed.sql`
4. Set a strong JWT secret: `npx wrangler secret put JWT_SECRET`.
5. Deploy the API: `npx wrangler deploy` → note the `https://shifacare-api.<you>.workers.dev` URL.
6. Build the frontend pointing at the API:
   `cd ../frontend && VITE_API_URL=https://shifacare-api.<you>.workers.dev npm run build`
7. Deploy to Pages: `npx wrangler pages deploy dist --project-name shifacare-clinic`
   (`frontend/public/_redirects` already handles SPA deep links).
8. Change the demo account passwords immediately after first login.

## Verification performed

- TypeScript typecheck (frontend + worker) and production build: pass.
- Local D1 migrations + seed applied via Wrangler: pass (6 departments, 8 doctors,
  5 users, 8 sample appointments).
- **56 automated API checks** (`tests/api.test.mjs`) against the local Worker: health,
  meta, departments list/search/detail, doctors list/filter/search/fee/day/sort,
  doctor profile, slot generation (incl. Sunday closed), wrong-password 401, demo
  patient + admin login, protected-route 401, register/duplicate-409/validation-400,
  booking 201, **double-booking 409**, booked-slot marking, off-day/outside-hours/
  past-date/department-mismatch 400s, patient history + stats, cancel-other 403,
  cancel-own + slot re-book, non-admin 403 on all admin endpoints, admin stats,
  admin confirm → patient sees confirmed, invalid status 400, patient search,
  admin doctor create/update/delete, contact → admin inquiry workflow, pagination.
  **All 56 passed.**
- Browser screenshots (desktop 1440px, mobile 390px): home, doctors, doctor detail,
  booking, patient dashboard, admin overview — no horizontal overflow, no page errors.
- Live deployment verified: Pages site returns 200 (including SPA deep link `/doctors`),
  API `/api/health` OK, live demo admin login succeeds, live doctors list returns seed data.
- Note: in the build sandbox, external Unsplash images were blocked by the network proxy,
  so screenshots show the graceful gradient/initials fallback; the image URLs load
  normally in a regular browser.

## Known limitations (honest list)

- Demo/fictional data only — no real patient records, no medical advice, not for emergencies.
- No email/SMS notifications (no free transactional service wired); confirmation status
  is shown in the patient dashboard and managed in admin.
- No online payment; consultation fee is paid at the clinic desk.
- Doctor photos are by URL (no file storage) to stay 100% free; Cloudflare R2 free tier
  could be added later.
- JWTs are stateless (7-day expiry); logout clears the client token but does not revoke server-side.
- Rate limiting is per-isolate in-memory — adequate for a demo, not a distributed limiter.
- Appointment dates use the clinic's calendar date (no timezone conversion for patients abroad).
