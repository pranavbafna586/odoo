/**
 * Analytics SQL (§8). Every metric is computed in SQL, not JavaScript, and every
 * divide guards against zero with NULLIF. Retired vehicles are excluded from the
 * utilization denominator — a retired van isn't idle capacity, it's gone.
 */
import { query, queryOne } from "@/lib/db/query";
import { num } from "@/lib/utils";
import type { DashboardKpis, AnalyticsKpis, VehicleStatus } from "@/types/domain";

/** The 7 dashboard KPI tiles, in one round-trip. */
export async function getDashboardKpis(): Promise<DashboardKpis> {
  const row = await queryOne<{
    active_vehicles: string;
    available_vehicles: string;
    in_maintenance: string;
    active_trips: string;
    pending_trips: string;
    drivers_on_duty: string;
    fleet_utilization: string | null;
  }>(`
    SELECT
      (SELECT count(*) FROM vehicles WHERE status = 'ON_TRIP')::text          AS active_vehicles,
      (SELECT count(*) FROM vehicles WHERE status = 'AVAILABLE')::text        AS available_vehicles,
      (SELECT count(*) FROM vehicles WHERE status = 'IN_SHOP')::text          AS in_maintenance,
      (SELECT count(*) FROM trips WHERE status = 'DISPATCHED')::text          AS active_trips,
      (SELECT count(*) FROM trips WHERE status = 'DRAFT')::text               AS pending_trips,
      (SELECT count(*) FROM drivers WHERE status = 'ON_TRIP')::text           AS drivers_on_duty,
      (
        SELECT round(
          count(*) FILTER (WHERE status = 'ON_TRIP')::numeric
          / NULLIF(count(*) FILTER (WHERE status <> 'RETIRED'), 0) * 100, 1
        )::text
        FROM vehicles
      ) AS fleet_utilization
  `);
  return {
    activeVehicles: Number(row?.active_vehicles ?? 0),
    availableVehicles: Number(row?.available_vehicles ?? 0),
    inMaintenance: Number(row?.in_maintenance ?? 0),
    activeTrips: Number(row?.active_trips ?? 0),
    pendingTrips: Number(row?.pending_trips ?? 0),
    driversOnDuty: Number(row?.drivers_on_duty ?? 0),
    fleetUtilization: num(row?.fleet_utilization ?? "0"),
  };
}

/** Vehicle status breakdown for the horizontal bars. */
export async function getVehicleStatusBreakdown(): Promise<{ status: VehicleStatus; count: number }[]> {
  const rows = await query<{ status: VehicleStatus; count: string }>(
    `SELECT status, count(*)::text FROM vehicles GROUP BY status ORDER BY count(*) DESC`,
  );
  return rows.map((r) => ({ status: r.status, count: Number(r.count) }));
}

// ---- Reports & Analytics KPIs (§8) — used in M10 but defined here with the rest ----

export async function getAnalyticsKpis(): Promise<AnalyticsKpis> {
  const row = await queryOne<{
    fuel_efficiency: string | null;
    fleet_utilization: string | null;
    operational_cost: string;
    vehicle_roi: string | null;
  }>(`
    WITH
    eff AS (
      SELECT SUM(t.actual_distance) AS dist, SUM(f.liters) AS liters
      FROM trips t JOIN fuel_logs f ON f.trip_id = t.id
      WHERE t.status = 'COMPLETED'
    ),
    util AS (
      SELECT count(*) FILTER (WHERE status = 'ON_TRIP')::numeric AS on_trip,
             count(*) FILTER (WHERE status <> 'RETIRED')       AS active
      FROM vehicles
    ),
    costs AS (
      SELECT
        (SELECT COALESCE(SUM(cost), 0)   FROM fuel_logs)         AS fuel,
        (SELECT COALESCE(SUM(cost), 0)   FROM maintenance_logs)  AS maint,
        (SELECT COALESCE(SUM(amount), 0) FROM expenses)          AS exp
    ),
    roi AS (
      SELECT
        (SELECT COALESCE(SUM(revenue), 0) FROM trips WHERE status = 'COMPLETED') AS revenue,
        (SELECT COALESCE(SUM(acquisition_cost), 0) FROM vehicles WHERE status <> 'RETIRED') AS acq
    )
    SELECT
      (SELECT round(dist / NULLIF(liters, 0), 2)::text FROM eff)                      AS fuel_efficiency,
      (SELECT round(on_trip / NULLIF(active, 0) * 100, 1)::text FROM util)            AS fleet_utilization,
      (SELECT (fuel + maint + exp)::text FROM costs)                                  AS operational_cost,
      (SELECT round(
         (roi.revenue - (costs.fuel + costs.maint)) / NULLIF(roi.acq, 0) * 100, 1
       )::text FROM roi, costs)                                                       AS vehicle_roi
  `);
  return {
    fuelEfficiency: row?.fuel_efficiency != null ? num(row.fuel_efficiency) : null,
    fleetUtilization: num(row?.fleet_utilization ?? "0"),
    operationalCost: num(row?.operational_cost ?? "0"),
    vehicleRoi: row?.vehicle_roi != null ? num(row.vehicle_roi) : null,
  };
}

/** Monthly revenue for the analytics bar chart (last 6 months). */
export async function getMonthlyRevenue(): Promise<{ month: string; revenue: number }[]> {
  const rows = await query<{ month: string; revenue: string }>(`
    SELECT to_char(date_trunc('month', completed_at), 'Mon YYYY') AS month,
           SUM(revenue)::text AS revenue
    FROM trips
    WHERE status = 'COMPLETED' AND completed_at >= (CURRENT_DATE - interval '6 months')
    GROUP BY date_trunc('month', completed_at)
    ORDER BY date_trunc('month', completed_at)
  `);
  return rows.map((r) => ({ month: r.month, revenue: num(r.revenue) }));
}

/** Top costliest vehicles (fuel + maintenance) for the horizontal bars. */
export async function getTopCostliestVehicles(limit = 5): Promise<{ name: string; cost: number }[]> {
  const rows = await query<{ name: string; cost: string }>(
    `SELECT v.name,
            (COALESCE(f.fuel, 0) + COALESCE(m.maint, 0))::text AS cost
     FROM vehicles v
     LEFT JOIN (SELECT vehicle_id, SUM(cost) AS fuel  FROM fuel_logs        GROUP BY vehicle_id) f ON f.vehicle_id = v.id
     LEFT JOIN (SELECT vehicle_id, SUM(cost) AS maint FROM maintenance_logs GROUP BY vehicle_id) m ON m.vehicle_id = v.id
     ORDER BY (COALESCE(f.fuel, 0) + COALESCE(m.maint, 0)) DESC
     LIMIT $1`,
    [limit],
  );
  return rows.map((r) => ({ name: r.name, cost: num(r.cost) }));
}
