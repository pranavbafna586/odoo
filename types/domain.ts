/** Enum unions mirroring the Postgres ENUM types (§3). Single source of truth. */

export type UserRole =
  | "ADMIN"
  | "FLEET_MANAGER"
  | "DISPATCHER"
  | "SAFETY_OFFICER"
  | "FINANCIAL_ANALYST";

export type VehicleStatus = "AVAILABLE" | "ON_TRIP" | "IN_SHOP" | "RETIRED";
export type VehicleType = "VAN" | "TRUCK" | "MINI" | "TRAILER" | "BIKE";
export type DriverStatus = "AVAILABLE" | "ON_TRIP" | "OFF_DUTY" | "SUSPENDED";
export type LicenseCategory = "LMV" | "HMV" | "MGV" | "TRAILER";
export type TripStatus = "DRAFT" | "DISPATCHED" | "COMPLETED" | "CANCELLED";
export type MaintStatus = "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
export type ExpenseType = "TOLL" | "PARKING" | "FINE" | "MISC";

/** Every status value the StatusBadge renders — drives the data-status CSS. */
export type AnyStatus =
  | VehicleStatus
  | DriverStatus
  | TripStatus
  | MaintStatus;

export const VEHICLE_TYPES: VehicleType[] = ["VAN", "TRUCK", "MINI", "TRAILER", "BIKE"];
export const LICENSE_CATEGORIES: LicenseCategory[] = ["LMV", "HMV", "MGV", "TRAILER"];
export const EXPENSE_TYPES: ExpenseType[] = ["TOLL", "PARKING", "FINE", "MISC"];
export const USER_ROLES: UserRole[] = [
  "ADMIN",
  "FLEET_MANAGER",
  "DISPATCHER",
  "SAFETY_OFFICER",
  "FINANCIAL_ANALYST",
];

/** Human labels for enums where the raw value isn't presentation-ready. */
export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: "Admin",
  FLEET_MANAGER: "Fleet Manager",
  DISPATCHER: "Dispatcher",
  SAFETY_OFFICER: "Safety Officer",
  FINANCIAL_ANALYST: "Financial Analyst",
};

export const STATUS_LABELS: Record<AnyStatus, string> = {
  AVAILABLE: "Available",
  ON_TRIP: "On Trip",
  IN_SHOP: "In Shop",
  RETIRED: "Retired",
  OFF_DUTY: "Off Duty",
  SUSPENDED: "Suspended",
  DRAFT: "Draft",
  DISPATCHED: "Dispatched",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  SCHEDULED: "Scheduled",
  IN_PROGRESS: "In Progress",
};

/** KPI shapes returned by analytics.repo — numbers already parsed at the boundary. */
export interface DashboardKpis {
  activeVehicles: number;
  availableVehicles: number;
  inMaintenance: number;
  activeTrips: number;
  pendingTrips: number;
  driversOnDuty: number;
  fleetUtilization: number; // percent
}

export interface AnalyticsKpis {
  fuelEfficiency: number | null; // km/l, null when no fuel data
  fleetUtilization: number; // percent
  operationalCost: number;
  vehicleRoi: number | null; // percent
}
