import { requireApiAccess } from "@/lib/api";
import { listTrips } from "@/lib/repositories/trip.repo";
import { listDispatchableVehicles } from "@/lib/repositories/vehicle.repo";
import { listAssignableDrivers } from "@/lib/repositories/driver.repo";
import { canWrite } from "@/lib/auth/rbac";
import { TripsClient } from "@/components/trips/trips-client";

export const dynamic = "force-dynamic";

export default async function TripsPage() {
  const session = await requireApiAccess("trips", "read");
  const writable = canWrite(session.role, "trips");

  const [trips, vehicles, drivers] = await Promise.all([
    listTrips(),
    writable ? listDispatchableVehicles() : Promise.resolve([]),
    writable ? listAssignableDrivers() : Promise.resolve([]),
  ]);

  return (
    <TripsClient
      initialTrips={trips}
      initialVehicles={vehicles}
      initialDrivers={drivers}
      canWrite={writable}
    />
  );
}
