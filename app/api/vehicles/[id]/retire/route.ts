import { NextResponse } from "next/server";
import { errorResponse, requireApiAccess } from "@/lib/api";
import { retireVehicle } from "@/lib/services/vehicle.service";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Ctx) {
  try {
    await requireApiAccess("fleet", "write");
    const { id } = await params;
    const vehicle = await retireVehicle(id);
    return NextResponse.json({ vehicle });
  } catch (e) {
    return errorResponse(e);
  }
}
