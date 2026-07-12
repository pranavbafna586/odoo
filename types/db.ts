/**
 * Row types mirroring the tables exactly (§3). NUMERIC columns arrive from pg as
 * `string` to preserve precision — repositories parse them to `number` at the
 * boundary and return the *Row-less* domain shapes below with `_num` suffixes gone.
 */
import type {
  UserRole,
  VehicleStatus,
  VehicleType,
  DriverStatus,
  LicenseCategory,
  TripStatus,
  MaintStatus,
  ExpenseType,
} from "./domain";

/** Raw shapes as pg returns them (NUMERIC = string, DATE/TIMESTAMPTZ = string). */
export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface VehicleRow {
  id: string;
  registration_number: string;
  name: string;
  model: string | null;
  type: VehicleType;
  max_load_capacity: string;
  odometer: string;
  acquisition_cost: string;
  region: string | null;
  status: VehicleStatus;
  created_at: string;
  updated_at: string;
}

export interface DriverRow {
  id: string;
  user_id: string | null;
  full_name: string;
  license_number: string;
  license_category: LicenseCategory;
  license_expiry_date: string;
  contact_number: string | null;
  safety_score: number;
  status: DriverStatus;
  created_at: string;
  updated_at: string;
}

export interface TripRow {
  id: string;
  trip_code: string;
  source: string;
  destination: string;
  vehicle_id: string | null;
  driver_id: string | null;
  cargo_weight: string;
  planned_distance: string;
  actual_distance: string | null;
  start_odometer: string | null;
  end_odometer: string | null;
  fuel_consumed: string | null;
  revenue: string;
  status: TripStatus;
  dispatched_at: string | null;
  completed_at: string | null;
  created_by: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface MaintenanceRow {
  id: string;
  vehicle_id: string;
  service_type: string;
  description: string | null;
  cost: string;
  start_date: string;
  end_date: string | null;
  status: MaintStatus;
  performed_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface FuelRow {
  id: string;
  vehicle_id: string;
  driver_id: string | null;
  trip_id: string | null;
  liters: string;
  cost: string;
  odometer_reading: string | null;
  logged_at: string;
  created_at: string;
}

export interface ExpenseRow {
  id: string;
  vehicle_id: string | null;
  trip_id: string | null;
  driver_id: string | null;
  type: ExpenseType;
  amount: string;
  description: string | null;
  incurred_at: string;
  created_at: string;
}

// ---- Parsed domain shapes (numbers parsed, ready for the UI) ----

export interface Vehicle {
  id: string;
  registration_number: string;
  name: string;
  model: string | null;
  type: VehicleType;
  max_load_capacity: number;
  odometer: number;
  acquisition_cost: number;
  region: string | null;
  status: VehicleStatus;
  created_at: string;
  updated_at: string;
}

export interface Driver {
  id: string;
  user_id: string | null;
  full_name: string;
  license_number: string;
  license_category: LicenseCategory;
  license_expiry_date: string;
  contact_number: string | null;
  safety_score: number;
  status: DriverStatus;
  is_license_expired: boolean; // derived at read time against CURRENT_DATE
  trips_completed: number; // derived aggregate
  created_at: string;
  updated_at: string;
}

export interface Trip {
  id: string;
  trip_code: string;
  source: string;
  destination: string;
  vehicle_id: string | null;
  driver_id: string | null;
  cargo_weight: number;
  planned_distance: number;
  actual_distance: number | null;
  start_odometer: number | null;
  end_odometer: number | null;
  fuel_consumed: number | null;
  revenue: number;
  status: TripStatus;
  dispatched_at: string | null;
  completed_at: string | null;
  created_by: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  // Joined labels for display (repo fills these in).
  vehicle_name?: string | null;
  driver_name?: string | null;
}

export interface Maintenance {
  id: string;
  vehicle_id: string;
  vehicle_name?: string | null;
  service_type: string;
  description: string | null;
  cost: number;
  start_date: string;
  end_date: string | null;
  status: MaintStatus;
  performed_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface FuelLog {
  id: string;
  vehicle_id: string;
  vehicle_name?: string | null;
  driver_id: string | null;
  driver_name?: string | null;
  trip_id: string | null;
  trip_code?: string | null;
  liters: number;
  cost: number;
  odometer_reading: number | null;
  logged_at: string;
  created_at: string;
}

export interface Expense {
  id: string;
  vehicle_id: string | null;
  vehicle_name?: string | null;
  trip_id: string | null;
  trip_code?: string | null;
  driver_id: string | null;
  type: ExpenseType;
  amount: number;
  description: string | null;
  incurred_at: string;
  created_at: string;
}
