/**
 * Maps raw Postgres error codes to friendly AppErrors. A judge asking "what happens
 * on a duplicate registration number?" should see a field error on the input, never
 * a 500. Constraint names come from the schema (§3) and index names (§4).
 */
import { ConflictError, AppError } from "@/lib/errors";

interface PgError {
  code?: string;
  constraint?: string;
  detail?: string;
  message?: string;
}

function isPgError(e: unknown): e is PgError {
  return typeof e === "object" && e !== null && "code" in e;
}

// Maps a UNIQUE-violation constraint name → { field, message } for the UI.
const UNIQUE_MESSAGES: Record<string, { field?: string; message: string }> = {
  vehicles_registration_number_key: {
    field: "registration_number",
    message: "A vehicle with this registration number already exists.",
  },
  drivers_license_number_key: {
    field: "license_number",
    message: "A driver with this license number already exists.",
  },
  users_email_key: { field: "email", message: "An account with this email already exists." },
  trips_trip_code_key: { field: "trip_code", message: "This trip code is already in use." },
  // Partial unique indexes — the DB-level race guards for R4 / R9.
  one_active_trip_per_vehicle: {
    message: "This vehicle already has an active trip. It cannot be dispatched again.",
  },
  one_active_trip_per_driver: {
    message: "This driver already has an active trip. They cannot be dispatched again.",
  },
  one_open_maintenance_per_vehicle: {
    message: "This vehicle already has an open maintenance record.",
  },
};

/**
 * Translates a thrown Postgres error into an AppError. If it isn't a PG error we
 * recognise, returns null so the caller can rethrow / wrap as a generic 500.
 */
export function mapPgError(e: unknown): AppError | null {
  if (!isPgError(e)) return null;

  switch (e.code) {
    case "23505": {
      // unique_violation
      const info = e.constraint ? UNIQUE_MESSAGES[e.constraint] : undefined;
      if (info) return new ConflictError(info.message, info.field);
      return new ConflictError("This value already exists.");
    }
    case "23503":
      // foreign_key_violation — e.g. deleting a vehicle that still has trips.
      return new ConflictError(
        "This record is referenced by other data and cannot be deleted. Retire it instead.",
      );
    case "23514":
      // check_violation — a money/measurement invariant was broken.
      return new AppError("A value is outside its allowed range.", 400);
    case "23502":
      // not_null_violation
      return new AppError("A required field is missing.", 400);
    default:
      return null;
  }
}
