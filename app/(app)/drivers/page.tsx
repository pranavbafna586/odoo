import { requireApiAccess } from "@/lib/api";
import { listDrivers } from "@/lib/repositories/driver.repo";
import { canWrite } from "@/lib/auth/rbac";
import { DriversClient } from "@/components/drivers/drivers-client";

export const dynamic = "force-dynamic";

export default async function DriversPage() {
  const session = await requireApiAccess("drivers", "read");
  const drivers = await listDrivers();
  return <DriversClient initialDrivers={drivers} canWrite={canWrite(session.role, "drivers")} />;
}
