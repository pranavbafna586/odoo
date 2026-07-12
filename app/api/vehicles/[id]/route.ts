import { NextResponse } from "next/server";
import { parseBody, errorResponse, requireApiAccess } from "@/lib/api";
import { updateVehicleSchema } from "@/lib/validators/vehicle.schema";
import { getVehicle, updateVehicle, deleteVehicle } from "@/lib/repositories/vehicle.repo";
import { NotFoundError } from "@/lib/errors";
import type { VehicleType } from "@/types/domain";

// NEXT 16: params is a Promise.
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    await requireApiAccess("fleet", "read");
    const { id } = await params;
    const vehicle = await getVehicle(id);
    if (!vehicle) throw new NotFoundError("Vehicle not found");
    return NextResponse.json({ vehicle });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    await requireApiAccess("fleet", "write");
    const { id } = await params;
    const input = await parseBody(req, updateVehicleSchema);
    const vehicle = await updateVehicle(id, {
      ...input,
      type: input.type as VehicleType | undefined,
      model: input.model === "" ? null : input.model,
      region: input.region === "" ? null : input.region,
    });
    if (!vehicle) throw new NotFoundError("Vehicle not found");
    return NextResponse.json({ vehicle });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    await requireApiAccess("fleet", "write");
    const { id } = await params;
    // ON DELETE RESTRICT on trips → PG 23503 → mapped to "retire instead" (§11).
    const ok = await deleteVehicle(id);
    if (!ok) throw new NotFoundError("Vehicle not found");
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
