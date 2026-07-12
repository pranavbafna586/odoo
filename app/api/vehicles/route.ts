import { NextResponse } from "next/server";
import { parseBody, errorResponse, requireApiAccess } from "@/lib/api";
import { createVehicleSchema } from "@/lib/validators/vehicle.schema";
import { listVehicles, createVehicle } from "@/lib/repositories/vehicle.repo";
import type { VehicleType } from "@/types/domain";

export async function GET() {
  try {
    await requireApiAccess("fleet", "read");
    return NextResponse.json({ vehicles: await listVehicles() });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    await requireApiAccess("fleet", "write");
    const input = await parseBody(req, createVehicleSchema);
    const vehicle = await createVehicle({
      registration_number: input.registration_number,
      name: input.name,
      model: input.model || null,
      type: input.type as VehicleType,
      max_load_capacity: input.max_load_capacity,
      odometer: input.odometer,
      acquisition_cost: input.acquisition_cost,
      region: input.region || null,
    });
    return NextResponse.json({ vehicle }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
