import { NextResponse } from "next/server";
import { parseBody, errorResponse, requireApiAccess } from "@/lib/api";
import { createMaintenanceSchema } from "@/lib/validators/maintenance.schema";
import { listMaintenance } from "@/lib/repositories/maintenance.repo";
import { openMaintenance } from "@/lib/services/maintenance.service";
import type { MaintStatus } from "@/types/domain";

// Maintenance is owned by the fleet resource (§10 — Fleet Manager territory).
export async function GET() {
  try {
    await requireApiAccess("fleet", "read");
    return NextResponse.json({ maintenance: await listMaintenance() });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireApiAccess("fleet", "write");
    const input = await parseBody(req, createMaintenanceSchema);
    const record = await openMaintenance(
      {
        vehicle_id: input.vehicle_id,
        service_type: input.service_type,
        description: input.description || null,
        cost: input.cost,
        start_date: input.start_date,
        status: input.status as MaintStatus,
        performed_by: input.performed_by || null,
      },
      session.sub,
    );
    return NextResponse.json({ maintenance: record }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
