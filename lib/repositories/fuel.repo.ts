/**
 * Fuel log SQL. Joins vehicle/driver/trip labels for display. No status transitions —
 * fuel logs are pure records that feed cost + efficiency analytics.
 */
import { query, queryOne } from "@/lib/db/query";
import { num, numOrNull } from "@/lib/utils";
import type { FuelRow, FuelLog } from "@/types/db";

type FuelJoinRow = FuelRow & {
  vehicle_name: string | null;
  driver_name: string | null;
  trip_code: string | null;
};

function mapFuel(r: FuelJoinRow): FuelLog {
  return {
    id: r.id,
    vehicle_id: r.vehicle_id,
    vehicle_name: r.vehicle_name,
    driver_id: r.driver_id,
    driver_name: r.driver_name,
    trip_id: r.trip_id,
    trip_code: r.trip_code,
    liters: num(r.liters),
    cost: num(r.cost),
    odometer_reading: numOrNull(r.odometer_reading),
    logged_at: r.logged_at,
    created_at: r.created_at,
  };
}

const SELECT_FUEL = `
  SELECT f.*, v.name AS vehicle_name, d.full_name AS driver_name, t.trip_code
  FROM fuel_logs f
  JOIN vehicles v ON v.id = f.vehicle_id
  LEFT JOIN drivers d ON d.id = f.driver_id
  LEFT JOIN trips  t ON t.id = f.trip_id`;

export async function listFuelLogs(): Promise<FuelLog[]> {
  const rows = await query<FuelJoinRow>(`${SELECT_FUEL} ORDER BY f.logged_at DESC, f.created_at DESC`);
  return rows.map(mapFuel);
}

export async function totalFuelCost(): Promise<number> {
  const row = await queryOne<{ total: string }>(
    `SELECT COALESCE(SUM(cost), 0)::text AS total FROM fuel_logs`,
  );
  return num(row?.total ?? "0");
}

export interface CreateFuelInput {
  vehicle_id: string;
  driver_id?: string | null;
  trip_id?: string | null;
  liters: number;
  cost: number;
  odometer_reading?: number | null;
  logged_at?: string;
}

export async function createFuelLog(input: CreateFuelInput): Promise<FuelLog> {
  const created = await queryOne<{ id: string }>(
    `INSERT INTO fuel_logs (vehicle_id, driver_id, trip_id, liters, cost, odometer_reading, logged_at)
     VALUES ($1,$2,$3,$4,$5,$6,COALESCE($7, CURRENT_DATE))
     RETURNING id`,
    [
      input.vehicle_id,
      input.driver_id ?? null,
      input.trip_id ?? null,
      input.liters,
      input.cost,
      input.odometer_reading ?? null,
      input.logged_at ?? null,
    ],
  );
  const row = await queryOne<FuelJoinRow>(`${SELECT_FUEL} WHERE f.id = $1`, [created!.id]);
  return mapFuel(row!);
}
