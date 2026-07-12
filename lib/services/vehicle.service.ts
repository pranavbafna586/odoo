/**
 * Vehicle status transitions (§5). retireVehicle is the only status-mutating path
 * for vehicles outside the trip/maintenance services. It must fail if the vehicle is
 * currently ON_TRIP — you can't retire a van that's out on the road.
 */
import { withTransaction, lockRow } from "@/lib/db/query";
import { NotFoundError, RuleViolationError } from "@/lib/errors";
import { getVehicle } from "@/lib/repositories/vehicle.repo";
import type { VehicleRow } from "@/types/db";

export async function retireVehicle(vehicleId: string) {
  return withTransaction(async (client) => {
    const vehicle = await lockRow<VehicleRow>(client, "vehicles", vehicleId);
    if (!vehicle) throw new NotFoundError("Vehicle not found");

    if (vehicle.status === "RETIRED") {
      throw new RuleViolationError("This vehicle is already retired.");
    }
    if (vehicle.status === "ON_TRIP") {
      throw new RuleViolationError(
        "Vehicle is currently ON_TRIP and cannot be retired. Complete or cancel its trip first.",
      );
    }
    if (vehicle.status === "IN_SHOP") {
      throw new RuleViolationError(
        "Vehicle is IN_SHOP. Close its maintenance record before retiring.",
      );
    }

    await client.query(`UPDATE vehicles SET status = 'RETIRED' WHERE id = $1`, [vehicleId]);
    return getVehicle(vehicleId, client);
  });
}
