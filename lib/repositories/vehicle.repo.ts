/**
 * Vehicle SQL. All queries parameterized. NUMERIC columns parsed to number at the
 * boundary via mapVehicle(). This is the ONLY place vehicle SQL lives (§2).
 */
import { query, queryOne, type Queryable } from "@/lib/db/query";
import { num } from "@/lib/utils";
import type { VehicleRow, Vehicle } from "@/types/db";
import type { VehicleStatus } from "@/types/domain";

export function mapVehicle(r: VehicleRow): Vehicle {
  return {
    id: r.id,
    registration_number: r.registration_number,
    name: r.name,
    model: r.model,
    type: r.type,
    max_load_capacity: num(r.max_load_capacity),
    odometer: num(r.odometer),
    acquisition_cost: num(r.acquisition_cost),
    region: r.region,
    status: r.status,
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

export async function listVehicles(): Promise<Vehicle[]> {
  const rows = await query<VehicleRow>(`SELECT * FROM vehicles ORDER BY name`);
  return rows.map(mapVehicle);
}

/** Only vehicles assignable to a trip (R2): AVAILABLE and not in open maintenance. */
export async function listDispatchableVehicles(): Promise<Vehicle[]> {
  const rows = await query<VehicleRow>(
    `SELECT v.* FROM vehicles v
     WHERE v.status = 'AVAILABLE'
       AND NOT EXISTS (
         SELECT 1 FROM maintenance_logs m
         WHERE m.vehicle_id = v.id AND m.status IN ('SCHEDULED','IN_PROGRESS')
       )
     ORDER BY v.name`,
  );
  return rows.map(mapVehicle);
}

export async function getVehicle(id: string, client?: Queryable): Promise<Vehicle | null> {
  const row = await queryOne<VehicleRow>(`SELECT * FROM vehicles WHERE id = $1`, [id], client);
  return row ? mapVehicle(row) : null;
}

export interface CreateVehicleInput {
  registration_number: string;
  name: string;
  model?: string | null;
  type: VehicleRow["type"];
  max_load_capacity: number;
  odometer?: number;
  acquisition_cost?: number;
  region?: string | null;
}

export async function createVehicle(input: CreateVehicleInput): Promise<Vehicle> {
  const row = await queryOne<VehicleRow>(
    `INSERT INTO vehicles
       (registration_number, name, model, type, max_load_capacity, odometer, acquisition_cost, region)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     RETURNING *`,
    [
      input.registration_number,
      input.name,
      input.model ?? null,
      input.type,
      input.max_load_capacity,
      input.odometer ?? 0,
      input.acquisition_cost ?? 0,
      input.region ?? null,
    ],
  );
  return mapVehicle(row!);
}

export interface UpdateVehicleInput {
  name?: string;
  model?: string | null;
  type?: VehicleRow["type"];
  max_load_capacity?: number;
  odometer?: number;
  acquisition_cost?: number;
  region?: string | null;
}

/** Partial update. Never touches status — status is transition-layer only (§5). */
export async function updateVehicle(id: string, input: UpdateVehicleInput): Promise<Vehicle | null> {
  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;
  for (const [k, v] of Object.entries(input)) {
    if (v === undefined) continue;
    fields.push(`${k} = $${i++}`);
    values.push(v);
  }
  if (fields.length === 0) return getVehicle(id);
  values.push(id);
  const row = await queryOne<VehicleRow>(
    `UPDATE vehicles SET ${fields.join(", ")} WHERE id = $${i} RETURNING *`,
    values,
  );
  return row ? mapVehicle(row) : null;
}

/** Hard delete. Fails with 23503 if trips reference it → mapped to "retire instead". */
export async function deleteVehicle(id: string): Promise<boolean> {
  const row = await queryOne<{ id: string }>(`DELETE FROM vehicles WHERE id = $1 RETURNING id`, [id]);
  return !!row;
}

export async function countVehiclesByStatus(): Promise<Record<VehicleStatus, number>> {
  const rows = await query<{ status: VehicleStatus; count: string }>(
    `SELECT status, count(*)::text FROM vehicles GROUP BY status`,
  );
  const out = { AVAILABLE: 0, ON_TRIP: 0, IN_SHOP: 0, RETIRED: 0 } as Record<VehicleStatus, number>;
  for (const r of rows) out[r.status] = Number(r.count);
  return out;
}
