-- All tables + constraints. CHECK constraints enforce money/measurement invariants
-- at the DB level so no bad row can ever exist, regardless of application bugs.

CREATE TABLE IF NOT EXISTS users (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email          CITEXT UNIQUE NOT NULL,
  password_hash  TEXT NOT NULL,
  full_name      TEXT NOT NULL,
  role           user_role NOT NULL,
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vehicles (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_number TEXT UNIQUE NOT NULL,                    -- RULE R1: unique
  name                TEXT NOT NULL,                           -- "VAN-05"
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

CREATE TABLE IF NOT EXISTS drivers (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID REFERENCES users(id) ON DELETE SET NULL,   -- optional login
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

CREATE TABLE IF NOT EXISTS trips (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_code        TEXT UNIQUE NOT NULL,                       -- TR001, generated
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
  revenue          NUMERIC(12,2) NOT NULL DEFAULT 0,           -- needed for ROI
  status           trip_status NOT NULL DEFAULT 'DRAFT',
  dispatched_at    TIMESTAMPTZ,
  completed_at     TIMESTAMPTZ,
  created_by       UUID REFERENCES users(id),
  notes            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_odometer IS NULL OR start_odometer IS NULL OR end_odometer >= start_odometer)
);

CREATE TABLE IF NOT EXISTS maintenance_logs (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id   UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  service_type TEXT NOT NULL,                                  -- "Oil Change"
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

CREATE TABLE IF NOT EXISTS fuel_logs (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id       UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  driver_id        UUID REFERENCES drivers(id) ON DELETE SET NULL,
  trip_id          UUID REFERENCES trips(id) ON DELETE SET NULL,
  liters           NUMERIC(10,2) NOT NULL CHECK (liters > 0),
  cost             NUMERIC(12,2) NOT NULL CHECK (cost >= 0),
  odometer_reading NUMERIC(12,2),
  logged_at        DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS expenses (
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
