# TransitOps — Smart Transport Operations Platform

You are building **TransitOps**, a full-stack transport operations platform, for an 8-hour hackathon.
This file is the single source of truth. Follow it exactly. Do not substitute technologies.

---

## 0. NON-NEGOTIABLE CONSTRAINTS

Read these first. Violating any one of them fails the project.

| Constraint | Rule |
|---|---|
| **No ORM** | No Prisma, no Drizzle, no TypeORM, no Sequelize. Use **`pg` (node-postgres)** with hand-written SQL only. |
| **Local database** | PostgreSQL is **already installed and running natively on localhost:5432**. Do NOT create a `docker-compose.yml`. Do NOT suggest Docker. Connect via `DATABASE_URL` in `.env.local`. No Neon, no Supabase, no cloud DB — the app must run with zero internet access after `npm install`. |
| **No static JSON as a data source** | Every screen reads from Postgres. JSON is allowed *only* inside the seed script. No mock arrays in components. |
| **All custom CSS in `globals.css`** | See §6. No `.module.css`, no styled-components, no inline `style={{}}` except for genuinely dynamic values (e.g. a chart bar width computed at runtime). |
| **Money & measurements** | `NUMERIC(12,2)` in Postgres, never `float`/`real`. Parse to `number` at the API boundary. |
| **Every status change is transactional** | See §5. `BEGIN` → `SELECT ... FOR UPDATE` → mutate → `COMMIT`. Never update vehicle/driver/trip status outside a transaction. |

**Stack:** Next.js 15 (App Router) · TypeScript (strict) · PostgreSQL (local, native install) · `pg` · Zod · shadcn/ui · Tailwind · **Framer Motion** · Recharts · `bcryptjs` + `jose`

**Design tooling:** The **UI/UX Pro Max** skill is installed in this project (`.claude/skills/ui-ux-pro-max`). Read §14 before you invoke it — it is a **polish-pass tool only** and must not be used to redesign the layout.

shadcn/ui is **already installed**. Do not re-run `shadcn init`. Import components from `@/components/ui/*`.

---

## 1. WHAT WE ARE BUILDING

A centralized platform replacing spreadsheets and paper logbooks for a logistics company. It manages the full lifecycle: vehicle registration → driver management → trip dispatch → maintenance → fuel/expense logging → analytics.

**The core value proposition is the enforcement of business rules through automatic, atomic status transitions.** Every other feature is supporting cast. If you must cut scope, cut analytics polish — never cut rule enforcement.

### Roles (4 + admin)

| Role | Owns |
|---|---|
| `FLEET_MANAGER` | Vehicles, maintenance, fleet lifecycle |
| `DISPATCHER` | Trips, dispatch board (the problem PDF calls this "Driver" — it means the person creating trips; use **Dispatcher**) |
| `SAFETY_OFFICER` | Drivers, license compliance, safety scores |
| `FINANCIAL_ANALYST` | Fuel, expenses, cost analytics |
| `ADMIN` | Everything, plus Settings |

---

## 2. FOLDER STRUCTURE

Create this skeleton **before writing any feature code**. Do not deviate.

```
transitops/
├── .env.local                      # DATABASE_URL, JWT_SECRET
├── .env.example                    # committed
├── README.md                       # setup in <5 commands
│
├── db/
│   ├── migrations/
│   │   ├── 001_extensions.sql      # citext, pgcrypto
│   │   ├── 002_enums.sql           # all ENUM types
│   │   ├── 003_tables.sql          # all tables + constraints
│   │   ├── 004_indexes.sql
│   │   └── 005_triggers.sql        # updated_at auto-touch
│   ├── seed.sql                    # demo data (§9)
│   ├── migrate.ts                  # runs migrations/*.sql in order, idempotent
│   └── reset.ts                    # drop schema + migrate + seed
│
├── src/
│   ├── lib/
│   │   ├── db/
│   │   │   ├── pool.ts             # singleton pg.Pool (survives HMR)
│   │   │   ├── query.ts            # query<T>(), queryOne<T>(), withTransaction()
│   │   │   └── errors.ts           # maps PG codes (23505, 23503) → app errors
│   │   ├── repositories/           # SQL lives HERE and nowhere else
│   │   │   ├── vehicle.repo.ts
│   │   │   ├── driver.repo.ts
│   │   │   ├── trip.repo.ts
│   │   │   ├── maintenance.repo.ts
│   │   │   ├── fuel.repo.ts
│   │   │   ├── expense.repo.ts
│   │   │   ├── analytics.repo.ts
│   │   │   └── user.repo.ts
│   │   ├── services/               # business rules + transactions (§5)
│   │   │   ├── trip.service.ts     # dispatchTrip, completeTrip, cancelTrip
│   │   │   ├── maintenance.service.ts
│   │   │   ├── vehicle.service.ts
│   │   │   └── analytics.service.ts
│   │   ├── validators/             # Zod schemas, shared client+server
│   │   │   ├── vehicle.schema.ts
│   │   │   ├── driver.schema.ts
│   │   │   ├── trip.schema.ts
│   │   │   ├── maintenance.schema.ts
│   │   │   └── auth.schema.ts
│   │   ├── auth/
│   │   │   ├── session.ts          # jose sign/verify, httpOnly cookie
│   │   │   ├── password.ts         # bcryptjs hash/compare
│   │   │   └── rbac.ts             # PERMISSIONS matrix + can() + requireRole()
│   │   ├── errors.ts               # AppError, ValidationError, RuleViolationError
│   │   ├── motion.ts               # ALL Framer Motion variants live here (§14)
│   │   ├── csv.ts                  # rows → CSV string (RFC 4180 escaping)
│   │   └── utils.ts                # cn(), formatCurrency, formatDate
│   │
│   ├── types/
│   │   ├── db.ts                   # row types mirroring tables exactly
│   │   └── domain.ts               # enums, DTOs, KPI shapes
│   │
│   ├── app/
│   │   ├── globals.css             # ALL custom CSS (§6)
│   │   ├── layout.tsx
│   │   ├── (auth)/login/page.tsx
│   │   ├── (app)/
│   │   │   ├── layout.tsx          # Sidebar + Topbar shell
│   │   │   ├── dashboard/page.tsx
│   │   │   ├── fleet/page.tsx
│   │   │   ├── drivers/page.tsx
│   │   │   ├── trips/page.tsx      # the Dispatcher screen
│   │   │   ├── maintenance/page.tsx
│   │   │   ├── expenses/page.tsx
│   │   │   ├── analytics/page.tsx
│   │   │   └── settings/page.tsx
│   │   └── api/                    # REST layer — judges asked for "backend APIs"
│   │       ├── auth/login/route.ts
│   │       ├── auth/logout/route.ts
│   │       ├── auth/me/route.ts
│   │       ├── vehicles/route.ts           # GET list, POST create
│   │       ├── vehicles/[id]/route.ts      # GET, PATCH, DELETE
│   │       ├── drivers/route.ts
│   │       ├── drivers/[id]/route.ts
│   │       ├── trips/route.ts
│   │       ├── trips/[id]/dispatch/route.ts
│   │       ├── trips/[id]/complete/route.ts
│   │       ├── trips/[id]/cancel/route.ts
│   │       ├── maintenance/route.ts
│   │       ├── maintenance/[id]/close/route.ts
│   │       ├── fuel/route.ts
│   │       ├── expenses/route.ts
│   │       ├── analytics/kpis/route.ts
│   │       └── export/[report]/route.ts    # CSV download
│   │
│   ├── components/
│   │   ├── ui/                     # shadcn — DO NOT EDIT
│   │   ├── layout/
│   │   │   ├── sidebar.tsx         # role-filtered nav
│   │   │   └── topbar.tsx          # search + role chip + logout
│   │   ├── shared/
│   │   │   ├── status-badge.tsx    # ONE component for every status enum
│   │   │   ├── kpi-card.tsx
│   │   │   ├── data-table.tsx      # sortable + filterable + empty state
│   │   │   ├── confirm-dialog.tsx
│   │   │   ├── rule-violation-alert.tsx   # the red box in the wireframe (animated, §14)
│   │   │   ├── animated-number.tsx        # KPI count-up
│   │   │   ├── page-transition.tsx        # 150ms fade wrapper for route content
│   │   │   └── export-button.tsx
│   │   ├── fleet/
│   │   ├── drivers/
│   │   ├── trips/
│   │   ├── maintenance/
│   │   └── analytics/
│   │
│   ├── hooks/
│   │   └── use-toast.ts            # re-export sonner
│   └── middleware.ts               # auth guard + role-based route guard
```

---

## 3. DATABASE SCHEMA

Native Postgres `ENUM` types. **No status lookup tables** — the DB rejects invalid states at the type level.

```sql
-- 002_enums.sql
CREATE TYPE user_role       AS ENUM ('ADMIN','FLEET_MANAGER','DISPATCHER','SAFETY_OFFICER','FINANCIAL_ANALYST');
CREATE TYPE vehicle_status  AS ENUM ('AVAILABLE','ON_TRIP','IN_SHOP','RETIRED');
CREATE TYPE vehicle_type    AS ENUM ('VAN','TRUCK','MINI','TRAILER','BIKE');
CREATE TYPE driver_status   AS ENUM ('AVAILABLE','ON_TRIP','OFF_DUTY','SUSPENDED');
CREATE TYPE license_category AS ENUM ('LMV','HMV','MGV','TRAILER');
CREATE TYPE trip_status     AS ENUM ('DRAFT','DISPATCHED','COMPLETED','CANCELLED');
CREATE TYPE maint_status    AS ENUM ('SCHEDULED','IN_PROGRESS','COMPLETED','CANCELLED');
CREATE TYPE expense_type    AS ENUM ('TOLL','PARKING','FINE','MISC');
```

```sql
-- 003_tables.sql

CREATE TABLE users (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email          CITEXT UNIQUE NOT NULL,
  password_hash  TEXT NOT NULL,
  full_name      TEXT NOT NULL,
  role           user_role NOT NULL,
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE vehicles (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_number TEXT UNIQUE NOT NULL,           -- RULE: unique
  name                TEXT NOT NULL,                  -- "VAN-05"
  model               TEXT,
  type                vehicle_type NOT NULL,
  max_load_capacity   NUMERIC(10,2) NOT NULL CHECK (max_load_capacity > 0),
  odometer            NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (odometer >= 0),
  acquisition_cost    NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (acquisition_cost >= 0),
  region              TEXT,
  status              vehicle_status NOT NULL DEFAULT 'AVAILABLE',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE drivers (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID REFERENCES users(id) ON DELETE SET NULL,  -- optional login
  full_name           TEXT NOT NULL,
  license_number      TEXT UNIQUE NOT NULL,
  license_category    license_category NOT NULL,
  license_expiry_date DATE NOT NULL,
  contact_number      TEXT,
  safety_score        INT NOT NULL DEFAULT 100 CHECK (safety_score BETWEEN 0 AND 100),
  status              driver_status NOT NULL DEFAULT 'AVAILABLE',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE trips (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_code        TEXT UNIQUE NOT NULL,              -- TR001, generated
  source           TEXT NOT NULL,
  destination      TEXT NOT NULL,
  vehicle_id       UUID REFERENCES vehicles(id) ON DELETE RESTRICT,
  driver_id        UUID REFERENCES drivers(id) ON DELETE RESTRICT,
  cargo_weight     NUMERIC(10,2) NOT NULL CHECK (cargo_weight > 0),
  planned_distance NUMERIC(10,2) NOT NULL CHECK (planned_distance > 0),
  actual_distance  NUMERIC(10,2),
  start_odometer   NUMERIC(12,2),
  end_odometer     NUMERIC(12,2),
  fuel_consumed    NUMERIC(10,2),
  revenue          NUMERIC(12,2) NOT NULL DEFAULT 0,  -- needed for ROI
  status           trip_status NOT NULL DEFAULT 'DRAFT',
  dispatched_at    TIMESTAMPTZ,
  completed_at     TIMESTAMPTZ,
  created_by       UUID REFERENCES users(id),
  notes            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_odometer IS NULL OR start_odometer IS NULL OR end_odometer >= start_odometer)
);

CREATE TABLE maintenance_logs (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id   UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  service_type TEXT NOT NULL,                          -- "Oil Change"
  description  TEXT,
  cost         NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cost >= 0),
  start_date   DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date     DATE,
  status       maint_status NOT NULL DEFAULT 'SCHEDULED',
  performed_by TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE TABLE fuel_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id      UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  driver_id       UUID REFERENCES drivers(id) ON DELETE SET NULL,
  trip_id         UUID REFERENCES trips(id) ON DELETE SET NULL,
  liters          NUMERIC(10,2) NOT NULL CHECK (liters > 0),
  cost            NUMERIC(12,2) NOT NULL CHECK (cost >= 0),
  odometer_reading NUMERIC(12,2),
  logged_at       DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE expenses (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id  UUID REFERENCES vehicles(id) ON DELETE CASCADE,
  trip_id     UUID REFERENCES trips(id) ON DELETE SET NULL,
  driver_id   UUID REFERENCES drivers(id) ON DELETE SET NULL,
  type        expense_type NOT NULL,
  amount      NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  description TEXT,
  incurred_at DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

**Partial unique index — this is the one that wins arguments with judges.** It makes double-dispatch *structurally impossible*, not just check-in-code impossible:

```sql
-- 004_indexes.sql
CREATE UNIQUE INDEX one_active_trip_per_vehicle
  ON trips (vehicle_id) WHERE status = 'DISPATCHED';
CREATE UNIQUE INDEX one_active_trip_per_driver
  ON trips (driver_id)  WHERE status = 'DISPATCHED';
CREATE UNIQUE INDEX one_open_maintenance_per_vehicle
  ON maintenance_logs (vehicle_id) WHERE status IN ('SCHEDULED','IN_PROGRESS');

CREATE INDEX idx_vehicles_status ON vehicles(status);
CREATE INDEX idx_drivers_status  ON drivers(status);
CREATE INDEX idx_trips_status    ON trips(status);
CREATE INDEX idx_fuel_vehicle    ON fuel_logs(vehicle_id);
CREATE INDEX idx_maint_vehicle   ON maintenance_logs(vehicle_id);
```

`005_triggers.sql`: one `set_updated_at()` trigger function, attached to every table with an `updated_at`.

---

## 4. THE TEN MANDATORY BUSINESS RULES

Implement each in `src/lib/services/`. Each must be enforced **server-side** and surfaced in the UI. Client-side disabling of buttons is a UX nicety, never the enforcement point.

| # | Rule | Where enforced |
|---|---|---|
| R1 | Vehicle registration number is unique | DB `UNIQUE` + catch PG `23505` → friendly field error |
| R2 | `RETIRED` or `IN_SHOP` vehicles never appear in dispatch selection | Repo query filters `status = 'AVAILABLE'` **and** service re-validates on dispatch |
| R3 | Drivers with expired license **or** `SUSPENDED` cannot be assigned | `license_expiry_date >= CURRENT_DATE AND status <> 'SUSPENDED'` — evaluate at **dispatch time**, not at seed time |
| R4 | A vehicle/driver already `ON_TRIP` cannot be assigned again | Row lock + status check + partial unique index |
| R5 | `cargo_weight <= vehicle.max_load_capacity` | Zod cross-field + service re-check against locked row |
| R6 | Dispatch → vehicle **and** driver both become `ON_TRIP`, trip → `DISPATCHED` | `dispatchTrip()` transaction |
| R7 | Complete → vehicle **and** driver both back to `AVAILABLE` | `completeTrip()` transaction |
| R8 | Cancel a dispatched trip → restore both to `AVAILABLE` | `cancelTrip()` transaction |
| R9 | Creating an active maintenance record → vehicle becomes `IN_SHOP` | `openMaintenance()` transaction |
| R10 | Closing maintenance → vehicle back to `AVAILABLE` **unless RETIRED** | `closeMaintenance()` — explicitly guard the retired case |

---

## 5. THE TRANSITION LAYER (most important code in the project)

**Rule: no route handler, server action, or component ever writes a `status` column directly.** Only these six service functions do:

```
dispatchTrip(tripId, actorId)
completeTrip(tripId, { endOdometer, fuelConsumed, actualDistance }, actorId)
cancelTrip(tripId, actorId)
openMaintenance(input, actorId)
closeMaintenance(maintenanceId, actorId)
retireVehicle(vehicleId, actorId)
```

Each follows this exact shape:

```ts
export async function dispatchTrip(tripId: string, actorId: string) {
  return withTransaction(async (client) => {
    // 1. Lock every row we will touch — prevents two dispatchers
    //    grabbing the same van at the same instant.
    const trip = await lockRow(client, 'trips', tripId);
    if (!trip) throw new NotFoundError('Trip not found');
    if (trip.status !== 'DRAFT')
      throw new RuleViolationError(`Only DRAFT trips can be dispatched (this one is ${trip.status})`);

    const vehicle = await lockRow(client, 'vehicles', trip.vehicle_id);
    const driver  = await lockRow(client, 'drivers',  trip.driver_id);

    // 2. Re-validate EVERY rule against the freshly locked rows.
    //    The UI checked these already. Check them again. State moves.
    const violations = checkDispatchRules(vehicle, driver, trip); // returns string[]
    if (violations.length) throw new RuleViolationError(violations);

    // 3. Mutate all three rows.
    await client.query(
      `UPDATE trips SET status='DISPATCHED', dispatched_at=now(),
                        start_odometer=$2 WHERE id=$1`,
      [tripId, vehicle.odometer]
    );
    await client.query(`UPDATE vehicles SET status='ON_TRIP' WHERE id=$1`, [trip.vehicle_id]);
    await client.query(`UPDATE drivers  SET status='ON_TRIP' WHERE id=$1`, [trip.driver_id]);

    return getTripById(client, tripId);
  });
  // COMMIT on success, ROLLBACK on any throw. All three rows move, or none do.
}
```

`checkDispatchRules()` is a **pure function** returning a list of human-readable violations. It is called in three places:
1. The service, against locked rows (the real enforcement).
2. The dispatch form, live, to render the red violation box from the wireframe.
3. Unit-testable in isolation, if time allows.

The wireframe's red box must read exactly like this:

```
Vehicle Capacity: 500 kg
Cargo Weight: 700 kg
✗ Capacity exceeded by 200 kg — dispatch blocked
```

Specific numbers, not "Invalid input". **This is the single most demo-critical UI element in the app.** Judges need to *see* the rule fire.

### Rules that are easy to get wrong

- `completeTrip` requires `end_odometer >= vehicle.odometer`. Also **write the new odometer back to the vehicle**, and derive `actual_distance = end_odometer - start_odometer` if not supplied.
- `cancelTrip` on a `DRAFT` trip must **not** touch vehicle/driver status (they were never `ON_TRIP`). Only a `DISPATCHED` → `CANCELLED` transition restores them. Getting this wrong corrupts state silently.
- `closeMaintenance` on a `RETIRED` vehicle leaves it `RETIRED`. Explicitly branch on this.
- A vehicle with an open maintenance record must not be dispatchable even if someone hand-set its status. Belt and braces.
- `retireVehicle` must fail if the vehicle is currently `ON_TRIP`.
- A driver whose license expires *while on a trip* may still complete it. Enforce R3 on **assignment only**, not completion.

---

## 6. STYLING — ALL CSS IN `globals.css`

Structure `src/app/globals.css` in exactly these four layers:

```css
@import "tailwindcss";

/* ---- 1. DESIGN TOKENS ---- */
:root {
  /* shadcn base tokens (already present) */

  /* domain status tokens — the whole app reads these, nothing else */
  --status-available:   oklch(0.72 0.17 150);   /* green  */
  --status-on-trip:     oklch(0.62 0.19 250);   /* blue   */
  --status-in-shop:     oklch(0.75 0.17 70);    /* amber  */
  --status-retired:     oklch(0.58 0.22 25);    /* red    */
  --status-off-duty:    oklch(0.65 0.02 260);   /* slate  */
  --status-suspended:   oklch(0.58 0.22 25);
  --status-draft:       oklch(0.70 0.02 260);
  --status-completed:   oklch(0.72 0.17 150);
  --status-cancelled:   oklch(0.58 0.22 25);

  --sidebar-w: 220px;
  --topbar-h: 56px;
}
.dark { /* re-declare the same tokens, tuned for dark bg */ }

/* ---- 2. BASE ---- */
@layer base { /* resets, focus-visible ring, scrollbar */ }

/* ---- 3. COMPONENT CLASSES ---- */
@layer components {
  .status-badge { /* shared shape: pill, 11px, uppercase, tracking-wide */ }
  .status-badge[data-status="AVAILABLE"] { background: var(--status-available); }
  .status-badge[data-status="ON_TRIP"]   { background: var(--status-on-trip); }
  /* ...one line per enum value, driven by the data-status attribute... */

  .kpi-card { }
  .rule-violation { /* the red dashed box from the wireframe */ }
  .app-sidebar { }
  .app-topbar { }
  .data-table { }
  .empty-state { }
}

/* ---- 4. UTILITIES ---- */
@layer utilities { .tabular { font-variant-numeric: tabular-nums; } }
```

**Rules:**
- Tailwind utility classes in JSX are fine and expected (shadcn depends on them). "All CSS in globals.css" means **every custom class and token** lives there — no CSS modules, no styled-components, no `<style>` tags.
- `StatusBadge` is **one component** used everywhere: `<StatusBadge status={v.status} />`. It sets `data-status={status}` and CSS does the rest. Never write per-status conditional color logic in TSX.
- Use `.tabular` on every numeric table column so digits align.
- Sidebar 220px fixed, content area scrolls independently. Match the wireframe: logo top-left, nav items with generous 12px vertical spacing, active item gets an amber left-border + tinted bg.
- Responsive: sidebar collapses to a `Sheet` drawer below `md`. Tables become stacked cards below `sm`. Test at 375px — "responsive" is a mandatory deliverable, not a bonus.

---

## 7. SCREENS (build in this order)

Follow the provided wireframe closely. It is the judges' expectation.

1. **Login** — split screen. Left: dark panel, TransitOps mark, "One login, four roles" with the four roles listed. Right: email + password + role hint. Show a real error state on bad credentials. Seeded demo accounts listed below the form so judges can click through fast.
2. **Dashboard** — 7 KPI cards in a row: Active Vehicles · Available Vehicles · In Maintenance · Active Trips · Pending Trips · Drivers On Duty · Fleet Utilization %. Below: "Recent Trips" table + "Vehicle Status" horizontal bar breakdown. Filters: vehicle type, status, region.
3. **Vehicle Registry** — table (Reg No · Name/Model · Type · Capacity · Odometer · Acq. Cost · Status), Add Vehicle dialog, filters + search. Footer note: *"Rule: Registration No. must be unique · Retired/In Shop vehicles are hidden from Trip Dispatcher."*
4. **Drivers & Safety** — table (Driver · License No · Category · Expiry · Contact · Trips Completed · Safety Score · Status). **Render expired licenses in red with an "EXPIRED" tag.** Footer note: *"Rule: Expired license or Suspended status → blocked from trip assignment."*
5. **Trip Dispatcher** — the money screen. Left: lifecycle stepper (Draft → Dispatched → Completed → Cancelled) + create-trip form with vehicle/driver dropdowns that **only contain assignable options**. Live rule-violation box below the form. Dispatch button disabled with a reason tooltip when violations exist. Right: "Live Board" of active trips with status chips.
6. **Maintenance** — Log Service Record form (vehicle, service type, cost, date, status) + Service Log table. Show the transition arrows from the wireframe: `Available → In Shop`, `In Shop → Available`.
7. **Fuel & Expenses** — Fuel Logs table (+ Log Fuel), Other Expenses table (+ Add Expense), and a bold footer: `TOTAL OPERATIONAL COST (AUTO) = FUEL + MAINTENANCE`.
8. **Reports & Analytics** — 4 KPI cards (Fuel Efficiency km/l · Fleet Utilization % · Operational Cost · Vehicle ROI %) + monthly revenue bar chart + "Top Costliest Vehicles" horizontal bars. CSV export button on each.
9. **Settings** — general (depot name, currency, distance unit) + the read-only RBAC matrix table.

---

## 8. ANALYTICS FORMULAS

Compute in **SQL**, not JavaScript. Guard every divide-by-zero with `NULLIF`.

```
Fuel Efficiency (km/l) = SUM(trips.actual_distance) / NULLIF(SUM(fuel_logs.liters), 0)
Fleet Utilization (%)  = COUNT(vehicles WHERE status='ON_TRIP')
                         / NULLIF(COUNT(vehicles WHERE status <> 'RETIRED'), 0) * 100
Operational Cost       = SUM(fuel_logs.cost) + SUM(maintenance_logs.cost) + SUM(expenses.amount)
Vehicle ROI (%)        = (SUM(trip.revenue) - (maintenance_cost + fuel_cost))
                         / NULLIF(vehicles.acquisition_cost, 0) * 100
```

Retired vehicles are excluded from the utilization denominator — a retired van isn't idle capacity, it's gone. Say this out loud in the demo; it shows you thought about the metric rather than copying the formula.

---

## 9. SEED DATA — YOUR DEMO PROPS

The seed is not filler. **Each bad-state record exists so a rule can be shown firing on stage.**

**Users** (password `demo1234` for all — print these on the login screen):
`admin@transitops.in` · `fleet@transitops.in` · `dispatch@transitops.in` · `safety@transitops.in` · `finance@transitops.in`

**Vehicles (7):**
| Name | Capacity | Status | Purpose in demo |
|---|---|---|---|
| VAN-05 | 500 kg | AVAILABLE | The hero. Used for the happy-path dispatch. |
| TRUCK-11 | 5000 kg | AVAILABLE | Second dispatchable option. |
| MINI-03 | 1000 kg | IN_SHOP | **Proves R2** — must be absent from the dispatch dropdown. |
| VAN-09 | 750 kg | RETIRED | **Proves R2** — must be absent from the dispatch dropdown. |
| TRUCK-04 | 5000 kg | ON_TRIP | **Proves R4** — already busy, cannot be double-booked. |
| MINI-08 | 800 kg | AVAILABLE | Filler for tables/charts. |
| TRAILER-01 | 12000 kg | AVAILABLE | Filler. |

**Drivers (5):**
| Name | License Expiry | Status | Purpose in demo |
|---|---|---|---|
| Alex | 2028-12-31 | AVAILABLE | The hero driver. |
| John | **2025-03-01 (EXPIRED)** | AVAILABLE | **Proves R3** — expired license blocks assignment. Renders red. |
| Priya | 2027-08-31 | ON_TRIP | **Proves R4** — already busy. |
| Suresh | 2027-01-31 | SUSPENDED | **Proves R3** — suspended blocks assignment. |
| Meena | 2029-06-30 | AVAILABLE | Filler. |

Note: John's license date is **in the past relative to today**. Do not use a relative date that could drift — hard-code a past date.

Also seed **6 months of completed trips, fuel logs, and maintenance records** across all vehicles. An analytics dashboard with one data point looks broken; the same dashboard with trend lines looks like a company. This is the cheapest credibility you will buy all day.

---

## 10. RBAC MATRIX

From the wireframe's Settings screen. Encode as a single object in `src/lib/auth/rbac.ts`; drive both the sidebar nav and `middleware.ts` from it.

| Role | Fleet | Drivers | Trips | Fuel/Exp | Analytics | Settings |
|---|---|---|---|---|---|---|
| ADMIN | ✎ | ✎ | ✎ | ✎ | ✎ | ✎ |
| FLEET_MANAGER | ✎ | ✎ | 👁 | — | ✎ | — |
| DISPATCHER | 👁 | 👁 | ✎ | — | — | — |
| SAFETY_OFFICER | — | ✎ | 👁 | — | — | — |
| FINANCIAL_ANALYST | 👁 | — | — | ✎ | ✎ | — |

✎ = write · 👁 = read · — = no access (hide from nav **and** 403 at the API)

Enforce at three layers: sidebar (hide), middleware (redirect), route handler (403). A judge *will* try hitting a forbidden route directly.

---

## 11. EDGE CASES — HANDLE ALL OF THESE

- Duplicate registration number → catch PG `23505`, return a field-level error on the reg-no input, not a 500.
- Two dispatchers dispatch the same vehicle simultaneously → second one fails cleanly on the row lock / partial unique index. Do not let both succeed.
- Cargo weight exactly equal to capacity → **allowed** (`<=`, not `<`).
- Negative or zero cargo weight / distance / liters → rejected by Zod *and* by a DB `CHECK`.
- Completing a trip with `end_odometer < start_odometer` → rejected with a clear message.
- Cancelling an already-`COMPLETED` trip → rejected.
- Deleting a vehicle that has trips → `ON DELETE RESTRICT` fires; catch `23503` and tell the user to retire it instead. **Retire, never delete** — history matters.
- Empty tables → render a proper empty state with a CTA, never a blank void.
- Fuel efficiency when liters = 0 → show `—`, not `NaN` or `Infinity`.
- Session expiry mid-action → redirect to `/login?next=...`.
- Trip with no fuel log yet → cost calculations must not crash.
- Timezone: store `TIMESTAMPTZ`, render in a single fixed locale (`en-IN`). Don't let a date silently shift a day.

---

## 12. EXECUTION ORDER

Ship a working vertical slice before polishing anything. Deploy/run the app end-to-end at step 3, not step 9.

1. Migrations + seed + `db/reset.ts`, pointed at the local Postgres instance. **Verify `npm run db:reset` works before writing a single React component.**
2. `pool.ts`, `query.ts`, `withTransaction()`, error mapping.
3. Auth: login, session cookie, middleware, RBAC matrix. Log in as each of the 5 users.
4. App shell: sidebar + topbar + `StatusBadge` + `DataTable` + `globals.css` tokens.
5. Vehicles CRUD → Drivers CRUD.
6. **Trip service + dispatch/complete/cancel + the violation box.** Budget the most time here. This is the demo.
7. Maintenance service (open/close).
8. Fuel + expenses.
9. Dashboard KPIs.
10. Analytics + charts + CSV export.
11. **Motion pass** (§14). Add the four sanctioned animations. Nothing more.
12. **UI/UX Pro Max polish pass** (§15). Bounded. Layout-preserving.
13. Responsive pass at 375px. Dark mode if time remains.

Add these scripts to `package.json`:
```json
"db:migrate": "tsx db/migrate.ts",
"db:seed": "tsx db/seed.ts",
"db:reset": "tsx db/reset.ts"
```

### Local Postgres setup

The database is created once, by hand:
```bash
psql -U postgres -c "CREATE DATABASE transitops;"
```

`.env.local`:
```
DATABASE_URL=postgresql://postgres:PASSWORD@localhost:5432/transitops
JWT_SECRET=<long random string>
```

`db/reset.ts` must: `DROP SCHEMA public CASCADE; CREATE SCHEMA public;` → run all migrations in order → run seed. It must be safely re-runnable any number of times, because it will be run many times today.

**Extensions:** `001_extensions.sql` runs `CREATE EXTENSION IF NOT EXISTS citext;` and `CREATE EXTENSION IF NOT EXISTS pgcrypto;`. `gen_random_uuid()` is built in on PG 13+, so pgcrypto is belt-and-braces. **If `citext` fails to install on this machine, do not debug it** — fall back to `email TEXT UNIQUE NOT NULL` and lowercase all emails in application code before insert/compare.

`README.md` must get a judge from clone to running app in **five commands or fewer**, and must state plainly that the app runs fully offline against a local Postgres instance with no cloud services.

---

## 13. CODE STANDARDS

- TypeScript `strict: true`. No `any`. No non-null assertions on DB results — narrow them.
- **Parameterized queries only.** `$1, $2`. Never template-literal a value into SQL. A judge may well ask about SQL injection; the answer should be "we never interpolate."
- Every mutation returns the updated entity so the UI can reconcile without a refetch.
- One Zod schema per entity, imported by both the form and the route handler. Validate at **both** ends.
- Errors: throw typed `AppError` subclasses in services; map to HTTP status in route handlers; surface via `sonner` toasts in the UI. A rule violation is a `422`, not a `500`.
- Server Components fetch data by default. Use Client Components only for forms and interactivity.
- Comment the *why*, not the *what* — especially on the locking and the retired-vehicle branch in `closeMaintenance`.

---

## 14. MOTION — FRAMER MOTION, ON A SHORT LEASH

Install: `npm i framer-motion`

The purpose of motion in this app is **to make the rule engine visible**. When a judge clicks Dispatch and a vehicle's badge morphs from green `AVAILABLE` to blue `ON_TRIP` while the driver's badge does the same in the row below, they *see* the atomic transaction happen. That is the entire point. Motion is not decoration here — it is evidence.

An ERP dashboard that animates everything does not read as "premium." It reads as **slow**. Judges notice lag instantly and forgive nothing. So there are exactly **four sanctioned animations** and a hard blocklist.

### The four sanctioned animations

**1. Status badge transition (the money moment).**
When a status changes, the badge cross-fades its colour and gives a single subtle scale pulse. Drive it with `layout` + a `key` on the status value so Framer Motion detects the change.
```tsx
<AnimatePresence mode="wait">
  <motion.span
    key={status}                       // remount on status change → triggers the animation
    className="status-badge" data-status={status}
    initial={{ opacity: 0, scale: 0.92 }}
    animate={{ opacity: 1, scale: 1 }}
    exit={{ opacity: 0, scale: 0.92 }}
    transition={{ duration: 0.18, ease: 'easeOut' }}
  >{label}</motion.span>
</AnimatePresence>
```
This lives **inside `StatusBadge`** and nowhere else. Every status in the app then animates for free.

**2. KPI count-up.** Dashboard numbers animate from 0 to value on mount, ~700ms, `easeOut`. Use `useMotionValue` + `animate()` + `useTransform` to round. Never animate on every re-render — mount only. Component: `shared/animated-number.tsx`.

**3. Rule-violation box.** The red box slides down + fades in when violations appear, and out when they clear. ~200ms. This is the second most important animation in the app — it draws the eye to the exact thing you want the judge looking at.
```tsx
<AnimatePresence>
  {violations.length > 0 && (
    <motion.div className="rule-violation"
      initial={{ opacity: 0, height: 0, y: -6 }}
      animate={{ opacity: 1, height: 'auto', y: 0 }}
      exit={{ opacity: 0, height: 0, y: -6 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}>
      ...
    </motion.div>
  )}
</AnimatePresence>
```

**4. Page transition.** A 150ms opacity fade on route content. That is all. `shared/page-transition.tsx`, applied once in `(app)/layout.tsx`.

Optionally, if and only if everything else is done: the trip lifecycle stepper (Draft → Dispatched → Completed) may animate its progress bar between stages. It is a nice beat during the demo. It is not worth one minute of debugging.

### Blocklist — do NOT animate these

- **Table rows.** No staggered list entrances. Fifty rows cascading in is the single most common way a hackathon UI comes to feel cheap and slow. Tables appear instantly.
- **Chart bars/lines** beyond Recharts' own built-in `isAnimationActive` default. Do not hand-roll chart animation.
- **Dialogs, dropdowns, sheets, toasts.** shadcn already animates these via Radix + Tailwind. Adding Framer Motion on top causes double-animation jank.
- **Sidebar nav items**, hover states, buttons. CSS `transition` handles these. Framer Motion is overkill and costs render time.
- Anything on a page with >100 DOM nodes updating at once.

### Motion rules

- **All variants live in `src/lib/motion.ts`** and are imported. No inline variant objects scattered across components. This mirrors the `globals.css` discipline: one source of truth.
- **Transform and opacity only.** Never animate `width`, `top`, `left`, or `margin` — they trigger layout and jank. `height: auto` is permitted only in the violation box, where the content is tiny.
- **Duration ceiling: 250ms** for interactions, 700ms for the KPI count-up. If it feels slow to you at hour 6, it will feel broken to a judge at minute 3.
- **Respect `prefers-reduced-motion`.** Wrap the app in `<MotionConfig reducedMotion="user">` in the root layout. One line; it is an accessibility answer you can give if asked.
- Framer Motion components are Client Components. Keep them **leaf-level** — `StatusBadge`, `AnimatedNumber`, `RuleViolationAlert`. Do **not** mark whole pages `"use client"` just to animate them, or you lose Server Component data fetching.

---

## 15. UI/UX PRO MAX — POLISH ONLY, NEVER REDESIGN

The UI/UX Pro Max skill is installed. It is a design knowledge base that makes AI-generated UI look professional rather than default. It is genuinely useful **and it is dangerous in this specific project**, for one reason:

> **The judges supplied a wireframe. They will compare our screens against it. Matching the wireframe beats being prettier than the wireframe.**

UI/UX Pro Max's instinct is to generate its own design system — its own colours, type scale, layout, and component patterns. If it is allowed to do that, we ship a beautiful app that does not match the brief, and we lose points on the deliverable that was explicitly specified.

### Hard rules

**Do NOT invoke UI/UX Pro Max during steps 1–11 of §12.** Build the entire app to the wireframe first, with the layout and status colours defined in §6 and §7. Function first, always.

**At step 12 only**, invoke it with an explicit, bounded scope. It may change:
- Typography scale, weights, letter-spacing, line-height
- Spacing rhythm and vertical alignment
- Elevation, borders, radii, shadow depth
- Chart palette (harmonised with, not replacing, the status tokens)
- Empty states, loading skeletons, focus rings
- Micro-copy and visual hierarchy within a card

It may **NOT** change:
- The screen layout or navigation structure (sidebar 220px left, topbar, content — per the wireframe)
- The nine screens or their contents (§7)
- The status colour semantics (§6): Available=green, On Trip=blue, In Shop=amber, Retired/Suspended=red. **These encode meaning, not taste.** A judge scanning the fleet table relies on them.
- The rule-violation box's red, dashed, prominent treatment
- Anything in `src/lib/` — it is a UI skill, it does not touch services, repositories, or SQL

**All output still lands in `globals.css`.** UI/UX Pro Max may propose new tokens and component classes; they go in the token block and `@layer components` of `globals.css`, per §6. It does not get to introduce CSS modules, styled-components, or inline `style={{}}`.

### Environment note

This machine is behind a corporate SSL proxy and `uipro init` fetches from GitHub, which may fail with `unable to get local issuer certificate`. If it does, use `uipro init --ai claude --offline`, which installs from assets bundled inside the CLI package with no network calls. The skill's search script also requires **Python 3**.

**If the skill will not install within 10 minutes, abandon it and hand-polish instead.** It is a nice-to-have. A polished-but-broken app loses to a plain-but-bulletproof one, every single time. Do not let a design tool consume the time budget reserved for the thing we are actually being judged on: the rule engine.