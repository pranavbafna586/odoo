import { requireApiAccess } from "@/lib/api";
import { listVehicles } from "@/lib/repositories/vehicle.repo";
import { canWrite } from "@/lib/auth/rbac";
import { FleetClient } from "@/components/fleet/fleet-client";

export const dynamic = "force-dynamic";

export default async function FleetPage() {
  // Server Component fetches directly from the repo (no round-trip through the API).
  const session = await requireApiAccess("fleet", "read");
  const vehicles = await listVehicles();
  const writable = canWrite(session.role, "fleet");

  return <FleetClient initialVehicles={vehicles} canWrite={writable} />;
}
