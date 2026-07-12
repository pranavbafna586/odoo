/**
 * Maintenance transitions (§5), completing R9 and R10.
 *
 * openMaintenance  (R9): an active (SCHEDULED/IN_PROGRESS) record → vehicle IN_SHOP.
 * closeMaintenance (R10): record → COMPLETED, vehicle back to AVAILABLE — UNLESS the
 *                          vehicle is RETIRED, in which case it stays RETIRED. That
 *                          retired branch is the easy-to-get-wrong case (§5).
 */
import { withTransaction, lockRow } from "@/lib/db/query";
import { NotFoundError, RuleViolationError } from "@/lib/errors";
import { getMaintenance, type CreateMaintenanceInput } from "@/lib/repositories/maintenance.repo";
import type { VehicleRow, MaintenanceRow } from "@/types/db";

/**
 * Open a maintenance record. If it's active, the vehicle becomes IN_SHOP — but only
 * from AVAILABLE. A vehicle ON_TRIP can't enter the shop (finish the trip first); a
 * RETIRED vehicle can log history but never changes status. The partial unique index
 * one_open_maintenance_per_vehicle is the DB backstop against two open records.
 */
export async function openMaintenance(input: CreateMaintenanceInput, actorId: string) {
  void actorId;
  return withTransaction(async (client) => {
    const vehicle = await lockRow<VehicleRow>(client, "vehicles", input.vehicle_id);
    if (!vehicle) throw new NotFoundError("Vehicle not found");

    const active = input.status === "SCHEDULED" || input.status === "IN_PROGRESS";

    if (active) {
      if (vehicle.status === "ON_TRIP")
        throw new RuleViolationError(
          `${vehicle.name} is ON_TRIP. Complete or cancel its trip before scheduling maintenance.`,
        );
      if (vehicle.status === "RETIRED")
        throw new RuleViolationError(
          `${vehicle.name} is RETIRED. Reactivate it before scheduling maintenance.`,
        );
    }

    const created = await client.query<{ id: string }>(
      `INSERT INTO maintenance_logs
         (vehicle_id, service_type, description, cost, start_date, status, performed_by)
       VALUES ($1,$2,$3,$4,COALESCE($5, CURRENT_DATE),$6,$7)
       RETURNING id`,
      [
        input.vehicle_id,
        input.service_type,
        input.description ?? null,
        input.cost ?? 0,
        input.start_date ?? null,
        input.status,
        input.performed_by ?? null,
      ],
    );

    // R9: active maintenance sends the vehicle to the shop.
    if (active && vehicle.status === "AVAILABLE") {
      await client.query(`UPDATE vehicles SET status='IN_SHOP' WHERE id=$1`, [input.vehicle_id]);
    }

    return getMaintenance(created.rows[0].id, client);
  });
}

/**
 * Close a maintenance record → COMPLETED, end_date = today. If the vehicle is IN_SHOP
 * it returns to AVAILABLE — but if it's RETIRED it STAYS RETIRED (R10). We branch on
 * this explicitly rather than blindly setting AVAILABLE, which would silently
 * un-retire a decommissioned vehicle.
 */
export async function closeMaintenance(maintenanceId: string, actorId: string) {
  void actorId;
  return withTransaction(async (client) => {
    const maint = await lockRow<MaintenanceRow>(client, "maintenance_logs", maintenanceId);
    if (!maint) throw new NotFoundError("Maintenance record not found");

    if (maint.status === "COMPLETED" || maint.status === "CANCELLED")
      throw new RuleViolationError(`This record is already ${maint.status}.`);

    const vehicle = await lockRow<VehicleRow>(client, "vehicles", maint.vehicle_id);

    await client.query(
      `UPDATE maintenance_logs
         SET status='COMPLETED', end_date=COALESCE(end_date, CURRENT_DATE)
       WHERE id=$1`,
      [maintenanceId],
    );

    // R10: return to service, UNLESS retired. Explicit branch — see §5.
    if (vehicle && vehicle.status !== "RETIRED") {
      await client.query(`UPDATE vehicles SET status='AVAILABLE' WHERE id=$1`, [maint.vehicle_id]);
    }
    // else: retired vehicle stays RETIRED — do nothing to its status.

    return getMaintenance(maintenanceId, client);
  });
}

/** Cancel a scheduled maintenance record. Frees the vehicle if it was sent to shop. */
export async function cancelMaintenance(maintenanceId: string, actorId: string) {
  void actorId;
  return withTransaction(async (client) => {
    const maint = await lockRow<MaintenanceRow>(client, "maintenance_logs", maintenanceId);
    if (!maint) throw new NotFoundError("Maintenance record not found");
    if (maint.status === "COMPLETED")
      throw new RuleViolationError("Completed maintenance cannot be cancelled.");
    if (maint.status === "CANCELLED")
      throw new RuleViolationError("This record is already cancelled.");

    const wasActive = maint.status === "SCHEDULED" || maint.status === "IN_PROGRESS";
    const vehicle = await lockRow<VehicleRow>(client, "vehicles", maint.vehicle_id);

    await client.query(`UPDATE maintenance_logs SET status='CANCELLED' WHERE id=$1`, [maintenanceId]);

    // If this was the record holding the vehicle IN_SHOP, release it (unless retired).
    if (wasActive && vehicle && vehicle.status === "IN_SHOP") {
      await client.query(`UPDATE vehicles SET status='AVAILABLE' WHERE id=$1`, [maint.vehicle_id]);
    }

    return getMaintenance(maintenanceId, client);
  });
}
