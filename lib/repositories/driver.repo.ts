/**
 * Driver SQL. Derives is_license_expired (against CURRENT_DATE, evaluated at read
 * time — never at seed time, per R3) and trips_completed as a correlated aggregate.
 */
import { query, queryOne, type Queryable } from "@/lib/db/query";
import type { DriverRow, Driver } from "@/types/db";
import type { DriverStatus, LicenseCategory } from "@/types/domain";

type DriverJoinRow = DriverRow & {
  is_license_expired: boolean;
  trips_completed: string;
};

function mapDriver(r: DriverJoinRow): Driver {
  return {
    id: r.id,
    user_id: r.user_id,
    full_name: r.full_name,
    license_number: r.license_number,
    license_category: r.license_category,
    license_expiry_date: r.license_expiry_date,
    contact_number: r.contact_number,
    safety_score: r.safety_score,
    status: r.status,
    is_license_expired: r.is_license_expired,
    trips_completed: Number(r.trips_completed),
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

const SELECT_DRIVER = `
  SELECT d.*,
         (d.license_expiry_date < CURRENT_DATE) AS is_license_expired,
         (SELECT count(*) FROM trips t
            WHERE t.driver_id = d.id AND t.status = 'COMPLETED')::text AS trips_completed
  FROM drivers d`;

export async function listDrivers(): Promise<Driver[]> {
  const rows = await query<DriverJoinRow>(`${SELECT_DRIVER} ORDER BY d.full_name`);
  return rows.map(mapDriver);
}

/**
 * Drivers assignable to a trip (R3): AVAILABLE status, not SUSPENDED, license valid.
 * Evaluated at dispatch time against CURRENT_DATE.
 */
export async function listAssignableDrivers(): Promise<Driver[]> {
  const rows = await query<DriverJoinRow>(
    `${SELECT_DRIVER}
     WHERE d.status = 'AVAILABLE'
       AND d.license_expiry_date >= CURRENT_DATE
     ORDER BY d.full_name`,
  );
  return rows.map(mapDriver);
}

export async function getDriver(id: string, client?: Queryable): Promise<Driver | null> {
  const row = await queryOne<DriverJoinRow>(`${SELECT_DRIVER} WHERE d.id = $1`, [id], client);
  return row ? mapDriver(row) : null;
}

export interface CreateDriverInput {
  full_name: string;
  license_number: string;
  license_category: LicenseCategory;
  license_expiry_date: string;
  contact_number?: string | null;
  safety_score?: number;
}

export async function createDriver(input: CreateDriverInput): Promise<Driver> {
  const created = await queryOne<{ id: string }>(
    `INSERT INTO drivers
       (full_name, license_number, license_category, license_expiry_date, contact_number, safety_score)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
    [
      input.full_name,
      input.license_number,
      input.license_category,
      input.license_expiry_date,
      input.contact_number ?? null,
      input.safety_score ?? 100,
    ],
  );
  return (await getDriver(created!.id))!;
}

export interface UpdateDriverInput {
  full_name?: string;
  license_number?: string;
  license_category?: LicenseCategory;
  license_expiry_date?: string;
  contact_number?: string | null;
  safety_score?: number;
  status?: DriverStatus;
}

/**
 * Partial update. status IS allowed here for OFF_DUTY/SUSPENDED admin toggles — but
 * NEVER to set ON_TRIP/AVAILABLE, which are trip-lifecycle-owned. The schema below
 * restricts the settable statuses accordingly.
 */
export async function updateDriver(id: string, input: UpdateDriverInput): Promise<Driver | null> {
  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;
  for (const [k, v] of Object.entries(input)) {
    if (v === undefined) continue;
    fields.push(`${k} = $${i++}`);
    values.push(v);
  }
  if (fields.length === 0) return getDriver(id);
  values.push(id);
  const updated = await queryOne<{ id: string }>(
    `UPDATE drivers SET ${fields.join(", ")} WHERE id = $${i} RETURNING id`,
    values,
  );
  return updated ? getDriver(updated.id) : null;
}

export async function deleteDriver(id: string): Promise<boolean> {
  const row = await queryOne<{ id: string }>(`DELETE FROM drivers WHERE id = $1 RETURNING id`, [id]);
  return !!row;
}
