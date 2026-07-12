/**
 * THE TRANSITION LAYER (§5) — the most important code in the project.
 *
 * Invariant: no route handler, server action, or component ever writes a trip /
 * vehicle / driver `status` column directly. Only these functions do, and every one
 * follows the same shape:
 *   withTransaction → SELECT ... FOR UPDATE every row we touch → re-validate rules
 *   against the freshly-locked rows → mutate all rows → COMMIT (or ROLLBACK on throw).
 *
 * All rows move, or none do. The row locks prevent two dispatchers grabbing the same
 * van at the same instant; the partial unique indexes (004_indexes.sql) are the DB's
 * last line of defence if a lock is somehow bypassed.
 */
import { withTransaction, lockRow } from "@/lib/db/query";
import { NotFoundError, RuleViolationError } from "@/lib/errors";
import { getTrip } from "@/lib/repositories/trip.repo";
import { checkDispatchRules } from "./dispatch-rules";
import { num } from "@/lib/utils";
import type { TripRow, VehicleRow, DriverRow } from "@/types/db";

/** Dispatch a DRAFT trip: vehicle + driver → ON_TRIP, trip → DISPATCHED. (R6) */
export async function dispatchTrip(tripId: string, actorId: string) {
  void actorId; // reserved for an audit trail; kept in the signature per §5
  return withTransaction(async (client) => {
    // 1. Lock every row we will touch.
    const trip = await lockRow<TripRow>(client, "trips", tripId);
    if (!trip) throw new NotFoundError("Trip not found");
    if (trip.status !== "DRAFT")
      throw new RuleViolationError(
        `Only DRAFT trips can be dispatched (this one is ${trip.status}).`,
      );
    if (!trip.vehicle_id || !trip.driver_id)
      throw new RuleViolationError("Trip is missing a vehicle or driver.");

    const vehicle = await lockRow<VehicleRow>(client, "vehicles", trip.vehicle_id);
    const driver = await lockRow<DriverRow>(client, "drivers", trip.driver_id);

    // Belt-and-braces: an open maintenance record must block dispatch even if the
    // vehicle's status column was hand-set to AVAILABLE (§5).
    const openMaint = await client.query(
      `SELECT 1 FROM maintenance_logs
       WHERE vehicle_id = $1 AND status IN ('SCHEDULED','IN_PROGRESS') LIMIT 1`,
      [trip.vehicle_id],
    );

    // 2. Re-validate EVERY rule against the freshly-locked rows. The UI checked these
    //    already; state moves, so we check again — this is the real enforcement point.
    const violations = checkDispatchRules(
      vehicle
        ? {
            name: vehicle.name,
            status: vehicle.status,
            max_load_capacity: num(vehicle.max_load_capacity),
            has_open_maintenance: (openMaint.rowCount ?? 0) > 0,
          }
        : null,
      driver
        ? {
            full_name: driver.full_name,
            status: driver.status,
            license_expiry_date: String(driver.license_expiry_date),
          }
        : null,
      { cargo_weight: num(trip.cargo_weight) },
    );
    if (violations.length) throw new RuleViolationError(violations);

    // 3. Mutate all three rows. start_odometer snapshots the vehicle's odometer.
    await client.query(
      `UPDATE trips SET status='DISPATCHED', dispatched_at=now(), start_odometer=$2 WHERE id=$1`,
      [tripId, vehicle!.odometer],
    );
    await client.query(`UPDATE vehicles SET status='ON_TRIP' WHERE id=$1`, [trip.vehicle_id]);
    await client.query(`UPDATE drivers  SET status='ON_TRIP' WHERE id=$1`, [trip.driver_id]);

    return getTrip(tripId, client);
  });
}

export interface CompleteTripInput {
  end_odometer: number;
  fuel_consumed?: number | null;
  actual_distance?: number | null;
}

/**
 * Complete a DISPATCHED trip: vehicle + driver → AVAILABLE, trip → COMPLETED. (R7)
 * Writes the new odometer back to the vehicle and derives actual_distance if absent.
 * A driver whose license expired WHILE on the trip may still complete it — R3 is an
 * assignment-time rule, not a completion-time rule (§5).
 */
export async function completeTrip(tripId: string, input: CompleteTripInput, actorId: string) {
  void actorId;
  return withTransaction(async (client) => {
    const trip = await lockRow<TripRow>(client, "trips", tripId);
    if (!trip) throw new NotFoundError("Trip not found");
    if (trip.status !== "DISPATCHED")
      throw new RuleViolationError(
        `Only DISPATCHED trips can be completed (this one is ${trip.status}).`,
      );

    const vehicle = await lockRow<VehicleRow>(client, "vehicles", trip.vehicle_id!);
    const driver = await lockRow<DriverRow>(client, "drivers", trip.driver_id!);

    const startOdo = num(trip.start_odometer ?? vehicle!.odometer);
    if (input.end_odometer < startOdo) {
      throw new RuleViolationError(
        `End odometer (${input.end_odometer} km) cannot be less than the start odometer (${startOdo} km).`,
      );
    }
    const actualDistance =
      input.actual_distance != null ? input.actual_distance : input.end_odometer - startOdo;

    await client.query(
      `UPDATE trips
         SET status='COMPLETED', completed_at=now(),
             end_odometer=$2, actual_distance=$3, fuel_consumed=$4
       WHERE id=$1`,
      [tripId, input.end_odometer, actualDistance, input.fuel_consumed ?? null],
    );
    // Write the new odometer back to the vehicle, then free both resources.
    await client.query(`UPDATE vehicles SET status='AVAILABLE', odometer=$2 WHERE id=$1`, [
      trip.vehicle_id,
      input.end_odometer,
    ]);
    await client.query(`UPDATE drivers SET status='AVAILABLE' WHERE id=$1`, [trip.driver_id]);

    return getTrip(tripId, client);
  });
}

/**
 * Cancel a trip. A DISPATCHED → CANCELLED transition restores vehicle + driver to
 * AVAILABLE (R8). A DRAFT → CANCELLED must NOT touch vehicle/driver status — they were
 * never ON_TRIP. Getting this wrong corrupts state silently (§5).
 */
export async function cancelTrip(tripId: string, actorId: string) {
  void actorId;
  return withTransaction(async (client) => {
    const trip = await lockRow<TripRow>(client, "trips", tripId);
    if (!trip) throw new NotFoundError("Trip not found");

    if (trip.status === "COMPLETED")
      throw new RuleViolationError("Completed trips cannot be cancelled.");
    if (trip.status === "CANCELLED")
      throw new RuleViolationError("This trip is already cancelled.");

    if (trip.status === "DISPATCHED") {
      // Only here do the resources need restoring — they were made ON_TRIP on dispatch.
      await client.query(`UPDATE vehicles SET status='AVAILABLE' WHERE id=$1`, [trip.vehicle_id]);
      await client.query(`UPDATE drivers  SET status='AVAILABLE' WHERE id=$1`, [trip.driver_id]);
    }
    // DRAFT → CANCELLED: nothing else moves.

    await client.query(`UPDATE trips SET status='CANCELLED' WHERE id=$1`, [tripId]);
    return getTrip(tripId, client);
  });
}
