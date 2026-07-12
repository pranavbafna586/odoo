import { requireApiAccess } from "@/lib/api";
import { listFuelLogs, totalFuelCost } from "@/lib/repositories/fuel.repo";
import { listExpenses, totalExpenses } from "@/lib/repositories/expense.repo";
import { totalMaintenanceCost } from "@/lib/repositories/maintenance.repo";
import { listVehicles } from "@/lib/repositories/vehicle.repo";
import { listDrivers } from "@/lib/repositories/driver.repo";
import { listTrips } from "@/lib/repositories/trip.repo";
import { canWrite } from "@/lib/auth/rbac";
import { ExpensesClient } from "@/components/expenses/expenses-client";

export const dynamic = "force-dynamic";

export default async function ExpensesPage() {
  const session = await requireApiAccess("expenses", "read");
  const [fuel, expenses, fuelCost, maintCost, expCost, vehicles, drivers, trips] = await Promise.all([
    listFuelLogs(),
    listExpenses(),
    totalFuelCost(),
    totalMaintenanceCost(),
    totalExpenses(),
    listVehicles(),
    listDrivers(),
    listTrips(),
  ]);

  return (
    <ExpensesClient
      initialFuel={fuel}
      initialExpenses={expenses}
      totals={{ fuel: fuelCost, maintenance: maintCost, expenses: expCost }}
      vehicles={vehicles.map((v) => ({ id: v.id, name: v.name }))}
      drivers={drivers.map((d) => ({ id: d.id, name: d.full_name }))}
      trips={trips.map((t) => ({ id: t.id, code: t.trip_code }))}
      canWrite={canWrite(session.role, "expenses")}
    />
  );
}
