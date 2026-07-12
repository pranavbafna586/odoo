import { requireSession } from "@/lib/auth/session";
import { getDashboardKpis, getVehicleStatusBreakdown } from "@/lib/repositories/analytics.repo";
import { listTrips } from "@/lib/repositories/trip.repo";
import { listVehicles } from "@/lib/repositories/vehicle.repo";
import { DashboardClient } from "@/components/analytics/dashboard-client";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await requireSession();
  const [kpis, breakdown, trips, vehicles] = await Promise.all([
    getDashboardKpis(),
    getVehicleStatusBreakdown(),
    listTrips(),
    listVehicles(),
  ]);

  // Regions for the filter dropdown, derived from the fleet.
  const regions = Array.from(new Set(vehicles.map((v) => v.region).filter(Boolean))) as string[];

  return (
    <DashboardClient
      name={session.name}
      kpis={kpis}
      breakdown={breakdown}
      recentTrips={trips.slice(0, 8)}
      vehicles={vehicles}
      regions={regions}
    />
  );
}
