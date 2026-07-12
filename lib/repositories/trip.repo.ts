/**
 * Trip SQL. List/get join vehicle + driver names for display. Status is NEVER set
 * here except at DRAFT creation — all transitions go through trip.service (§5).
 */
import { query, queryOne, type Queryable } from "@/lib/db/query";
import { num, numOrNull } from "@/lib/utils";
import type { TripRow, Trip } from "@/types/db";
import type { TripStatus } from "@/types/domain";

type TripJoinRow = TripRow & { vehicle_name: string | null; driver_name: string | null };

function mapTrip(r: TripJoinRow): Trip {
  return {
    id: r.id,
    trip_code: r.trip_code,
    source: r.source,
    destination: r.destination,
    vehicle_id: r.vehicle_id,
    driver_id: r.driver_id,
    cargo_weight: num(r.cargo_weight),
    planned_distance: num(r.planned_distance),
    actual_distance: numOrNull(r.actual_distance),
    start_odometer: numOrNull(r.start_odometer),
    end_odometer: numOrNull(r.end_odometer),
    fuel_consumed: numOrNull(r.fuel_consumed),
    revenue: num(r.revenue),
    status: r.status,
    dispatched_at: r.dispatched_at,
    completed_at: r.completed_at,
    created_by: r.created_by,
    notes: r.notes,
    created_at: r.created_at,
    updated_at: r.updated_at,
    vehicle_name: r.vehicle_name,
    driver_name: r.driver_name,
  };
}

const SELECT_TRIP = `
  SELECT t.*, v.name AS vehicle_name, d.full_name AS driver_name
  FROM trips t
  LEFT JOIN vehicles v ON v.id = t.vehicle_id
  LEFT JOIN drivers  d ON d.id = t.driver_id`;

export async function listTrips(): Promise<Trip[]> {
  const rows = await query<TripJoinRow>(
    `${SELECT_TRIP} ORDER BY
       CASE t.status WHEN 'DISPATCHED' THEN 0 WHEN 'DRAFT' THEN 1 ELSE 2 END,
       t.created_at DESC`,
  );
  return rows.map(mapTrip);
}

export async function listActiveTrips(): Promise<Trip[]> {
  const rows = await query<TripJoinRow>(
    `${SELECT_TRIP} WHERE t.status = 'DISPATCHED' ORDER BY t.dispatched_at DESC`,
  );
  return rows.map(mapTrip);
}

export async function getTrip(id: string, client?: Queryable): Promise<Trip | null> {
  const row = await queryOne<TripJoinRow>(`${SELECT_TRIP} WHERE t.id = $1`, [id], client);
  return row ? mapTrip(row) : null;
}

export async function countTripsByStatus(): Promise<Record<TripStatus, number>> {
  const rows = await query<{ status: TripStatus; count: string }>(
    `SELECT status, count(*)::text FROM trips GROUP BY status`,
  );
  const out = { DRAFT: 0, DISPATCHED: 0, COMPLETED: 0, CANCELLED: 0 } as Record<TripStatus, number>;
  for (const r of rows) out[r.status] = Number(r.count);
  return out;
}

/** Next trip code TR###, gap-tolerant (max existing + 1). */
async function nextTripCode(client: Queryable): Promise<string> {
  const row = await queryOne<{ n: number }>(
    `SELECT COALESCE(MAX(NULLIF(regexp_replace(trip_code, '\\D', '', 'g'), '')::int), 0) + 1 AS n
     FROM trips`,
    [],
    client,
  );
  return `TR${String(row?.n ?? 1).padStart(3, "0")}`;
}

export interface CreateTripInput {
  source: string;
  destination: string;
  vehicle_id: string;
  driver_id: string;
  cargo_weight: number;
  planned_distance: number;
  revenue?: number;
  notes?: string | null;
  created_by: string;
}

/** Creates a DRAFT trip. No status transition, no locking — nothing moves yet. */
export async function createDraftTrip(input: CreateTripInput, client?: Queryable): Promise<Trip> {
  const code = await nextTripCode(client ?? (undefined as never));
  const created = await queryOne<{ id: string }>(
    `INSERT INTO trips
       (trip_code, source, destination, vehicle_id, driver_id, cargo_weight, planned_distance, revenue, notes, created_by, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'DRAFT')
     RETURNING id`,
    [
      code,
      input.source,
      input.destination,
      input.vehicle_id,
      input.driver_id,
      input.cargo_weight,
      input.planned_distance,
      input.revenue ?? 0,
      input.notes ?? null,
      input.created_by,
    ],
    client,
  );
  return (await getTrip(created!.id, client))!;
}

export async function deleteTrip(id: string): Promise<boolean> {
  const row = await queryOne<{ id: string }>(
    `DELETE FROM trips WHERE id = $1 AND status = 'DRAFT' RETURNING id`,
    [id],
  );
  return !!row;
}
