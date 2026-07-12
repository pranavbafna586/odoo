import { errorResponse, requireApiAccess } from "@/lib/api";
import { toCsv } from "@/lib/csv";
import { NotFoundError } from "@/lib/errors";
import { listTrips } from "@/lib/repositories/trip.repo";
import { listFuelLogs } from "@/lib/repositories/fuel.repo";
import { listExpenses } from "@/lib/repositories/expense.repo";
import { listMaintenance } from "@/lib/repositories/maintenance.repo";
import { listVehicles } from "@/lib/repositories/vehicle.repo";
import { getMonthlyRevenue, getTopCostliestVehicles } from "@/lib/repositories/analytics.repo";
import { formatDate } from "@/lib/utils";
import type { Resource } from "@/lib/auth/rbac";

type Ctx = { params: Promise<{ report: string }> };

// Each report → the resource that guards it + a builder producing (headers, rows).
const REPORTS: Record<
  string,
  { resource: Resource; build: () => Promise<{ headers: string[]; rows: unknown[][] }> }
> = {
  trips: {
    resource: "trips",
    build: async () => {
      const trips = await listTrips();
      return {
        headers: ["Trip Code", "Source", "Destination", "Vehicle", "Driver", "Cargo (kg)", "Distance (km)", "Revenue", "Status", "Dispatched", "Completed"],
        rows: trips.map((t) => [t.trip_code, t.source, t.destination, t.vehicle_name, t.driver_name, t.cargo_weight, t.actual_distance ?? t.planned_distance, t.revenue, t.status, formatDate(t.dispatched_at), formatDate(t.completed_at)]),
      };
    },
  },
  fuel: {
    resource: "expenses",
    build: async () => {
      const fuel = await listFuelLogs();
      return {
        headers: ["Date", "Vehicle", "Driver", "Trip", "Litres", "Cost", "Odometer"],
        rows: fuel.map((f) => [formatDate(f.logged_at), f.vehicle_name, f.driver_name, f.trip_code, f.liters, f.cost, f.odometer_reading]),
      };
    },
  },
  expenses: {
    resource: "expenses",
    build: async () => {
      const expenses = await listExpenses();
      return {
        headers: ["Date", "Type", "Vehicle", "Trip", "Amount", "Description"],
        rows: expenses.map((e) => [formatDate(e.incurred_at), e.type, e.vehicle_name, e.trip_code, e.amount, e.description]),
      };
    },
  },
  maintenance: {
    resource: "fleet",
    build: async () => {
      const records = await listMaintenance();
      return {
        headers: ["Vehicle", "Service", "Cost", "Start", "End", "Status", "Performed By"],
        rows: records.map((m) => [m.vehicle_name, m.service_type, m.cost, formatDate(m.start_date), formatDate(m.end_date), m.status, m.performed_by]),
      };
    },
  },
  vehicles: {
    resource: "fleet",
    build: async () => {
      const vehicles = await listVehicles();
      return {
        headers: ["Reg No", "Name", "Model", "Type", "Capacity (kg)", "Odometer (km)", "Acquisition Cost", "Region", "Status"],
        rows: vehicles.map((v) => [v.registration_number, v.name, v.model, v.type, v.max_load_capacity, v.odometer, v.acquisition_cost, v.region, v.status]),
      };
    },
  },
  "monthly-revenue": {
    resource: "analytics",
    build: async () => {
      const data = await getMonthlyRevenue();
      return { headers: ["Month", "Revenue"], rows: data.map((d) => [d.month, d.revenue]) };
    },
  },
  "top-costliest": {
    resource: "analytics",
    build: async () => {
      const data = await getTopCostliestVehicles(10);
      return { headers: ["Vehicle", "Fuel + Maintenance Cost"], rows: data.map((d) => [d.name, d.cost]) };
    },
  },
};

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { report } = await params;
    const def = REPORTS[report];
    if (!def) throw new NotFoundError(`Unknown report: ${report}`);

    await requireApiAccess(def.resource, "read");
    const { headers, rows } = await def.build();
    const csv = toCsv(headers, rows);

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="transitops-${report}-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
