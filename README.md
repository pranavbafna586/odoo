# TransitOps — Smart Transport Operations Platform

A centralized platform that replaces spreadsheets and paper logbooks for a logistics
company. It manages the full lifecycle — vehicle registration → driver management →
trip dispatch → maintenance → fuel/expense logging → analytics — and its core value is
the **enforcement of business rules through automatic, atomic status transitions**.

Runs **fully offline** against a **local PostgreSQL** instance. No cloud services, no
Docker, no ORM — hand-written SQL via `node-postgres` only.

---

## Quick start (5 commands)

Prerequisites: **Node 18+** and **PostgreSQL 13+** running locally on `:5432`.

```bash
# 1. Install dependencies
npm install

# 2. Create the database (one-time; enter your postgres password if prompted)
psql -U postgres -c "CREATE DATABASE transitops;"

# 3. Point .env.local at your DB (copy the example, then edit the password)
cp .env.example .env.local     # then set DATABASE_URL's password

# 4. Create schema + load demo data (safe to re-run any time)
npm run db:reset

# 5. Start the app
npm run dev
```

Open **http://localhost:3000**.

`.env.local`:
```
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/transitops
JWT_SECRET=any-long-random-string
```

---

## Demo accounts

All five roles share the password **`demo1234`** (also printed on the login screen):

| Email | Role | Owns |
|---|---|---|
| `admin@transitops.in` | Admin | Everything + Settings |
| `fleet@transitops.in` | Fleet Manager | Vehicles, maintenance |
| `dispatch@transitops.in` | Dispatcher | Trips, dispatch board |
| `safety@transitops.in` | Safety Officer | Drivers, license compliance |
| `finance@transitops.in` | Financial Analyst | Fuel, expenses, cost analytics |

---

## What to look at during a demo

1. **Trip Dispatcher** (`/trips`) — the core. Pick an over-capacity load and watch the
   red rule-violation box fire with exact numbers (*"Capacity exceeded by 200 kg —
   dispatch blocked"*). Dispatch a valid trip and watch the vehicle **and** driver
   status badges morph from green `AVAILABLE` → blue `ON_TRIP` atomically.
2. **The seed is demo ammunition** — MINI-03 (`IN_SHOP`), VAN-09 (`RETIRED`),
   TRUCK-04 (`ON_TRIP`), John (expired license), Suresh (suspended) are all **absent
   from the dispatch dropdowns** by rule. 6 months of history back the analytics.
3. **⌘K** anywhere — jump to any screen or search vehicles/drivers/trips.
4. **RBAC** — log in as any role; forbidden screens vanish from the nav and 403 at the
   API (a judge hitting a forbidden route directly still gets blocked).

---

## Architecture highlights

- **No ORM.** All SQL is hand-written and parameterized (`$1, $2`) — SQL injection is
  structurally impossible; we never interpolate a value into SQL.
- **The transition layer** (`lib/services/`) is the heart. Every status change runs
  `BEGIN → SELECT … FOR UPDATE → re-validate rules → mutate → COMMIT`. All rows move or
  none do. Two dispatchers racing for the same van: the row lock + a **partial unique
  index** (`one_active_trip_per_vehicle`) make double-dispatch impossible at the DB.
- **One `checkDispatchRules()` pure function** enforces dispatch rules server-side
  (against locked rows) and renders the live violation box client-side — one source of
  truth.
- **Money** is `NUMERIC(12,2)` throughout, parsed to `number` only at the API boundary.
- **RBAC** enforced at three layers: sidebar (hide), proxy (redirect), route (403).
- **Analytics** computed in SQL with `NULLIF` divide-by-zero guards; retired vehicles
  excluded from the utilization denominator.

## Stack

Next.js 16 (App Router) · TypeScript (strict) · PostgreSQL (local) · `pg` · Zod ·
shadcn/ui · Tailwind v4 · Framer Motion · Recharts · `bcryptjs` + `jose`.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run db:reset` | Drop schema → migrate → seed (idempotent) |
| `npm run db:migrate` | Run migrations only |
| `npm run db:seed` | Seed demo data only |
| `npm run build` | Production build |
