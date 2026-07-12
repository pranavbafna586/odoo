/**
 * Maintenance SQL. List/get join the vehicle name for display. Status is set at
 * creation and by the maintenance service only (§5) — never elsewhere.
 */
import { query, queryOne, type Queryable } from "@/lib/db/query";
import { num } from "@/lib/utils";
import type { MaintenanceRow, Maintenance } from "@/types/db";
import type { MaintStatus } from "@/types/domain";

type MaintJoinRow = MaintenanceRow & { vehicle_name: string | null };

function mapMaintenance(r: MaintJoinRow): Maintenance {
  return {
    id: r.id,
    vehicle_id: r.vehicle_id,
    vehicle_name: r.vehicle_name,
    service_type: r.service_type,
    description: r.description,
    cost: num(r.cost),
    start_date: r.start_date,
    end_date: r.end_date,
    status: r.status,
    performed_by: r.performed_by,
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

const SELECT_MAINT = `
  SELECT m.*, v.name AS vehicle_name
  FROM maintenance_logs m
  JOIN vehicles v ON v.id = m.vehicle_id`;

export async function listMaintenance(): Promise<Maintenance[]> {
  const rows = await query<MaintJoinRow>(
    `${SELECT_MAINT} ORDER BY
       CASE m.status WHEN 'IN_PROGRESS' THEN 0 WHEN 'SCHEDULED' THEN 1 ELSE 2 END,
       m.start_date DESC`,
  );
  return rows.map(mapMaintenance);
}

export async function getMaintenance(id: string, client?: Queryable): Promise<Maintenance | null> {
  const row = await queryOne<MaintJoinRow>(`${SELECT_MAINT} WHERE m.id = $1`, [id], client);
  return row ? mapMaintenance(row) : null;
}

export async function totalMaintenanceCost(): Promise<number> {
  const row = await queryOne<{ total: string }>(
    `SELECT COALESCE(SUM(cost), 0)::text AS total FROM maintenance_logs`,
  );
  return num(row?.total ?? "0");
}

export interface CreateMaintenanceInput {
  vehicle_id: string;
  service_type: string;
  description?: string | null;
  cost?: number;
  start_date?: string;
  status: MaintStatus;
  performed_by?: string | null;
}
