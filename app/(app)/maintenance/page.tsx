import { requireApiAccess } from "@/lib/api";
import { listMaintenance } from "@/lib/repositories/maintenance.repo";
import { listVehicles } from "@/lib/repositories/vehicle.repo";
import { canWrite } from "@/lib/auth/rbac";
import { MaintenanceClient } from "@/components/maintenance/maintenance-client";

export const dynamic = "force-dynamic";

export default async function MaintenancePage() {
  const session = await requireApiAccess("fleet", "read");
  const [records, vehicles] = await Promise.all([listMaintenance(), listVehicles()]);
  return (
    <MaintenanceClient
      initialRecords={records}
      vehicles={vehicles}
      canWrite={canWrite(session.role, "fleet")}
    />
  );
}
