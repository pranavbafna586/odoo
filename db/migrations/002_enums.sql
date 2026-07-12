-- Native Postgres ENUMs. No status lookup tables — the DB rejects invalid states
-- at the type level. Guarded with DO blocks so migrate.ts stays idempotent.

DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('ADMIN','FLEET_MANAGER','DISPATCHER','SAFETY_OFFICER','FINANCIAL_ANALYST');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE vehicle_status AS ENUM ('AVAILABLE','ON_TRIP','IN_SHOP','RETIRED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE vehicle_type AS ENUM ('VAN','TRUCK','MINI','TRAILER','BIKE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE driver_status AS ENUM ('AVAILABLE','ON_TRIP','OFF_DUTY','SUSPENDED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE license_category AS ENUM ('LMV','HMV','MGV','TRAILER');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE trip_status AS ENUM ('DRAFT','DISPATCHED','COMPLETED','CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE maint_status AS ENUM ('SCHEDULED','IN_PROGRESS','COMPLETED','CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE expense_type AS ENUM ('TOLL','PARKING','FINE','MISC');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
