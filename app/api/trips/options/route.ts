import { NextResponse } from "next/server";
import { errorResponse, requireApiAccess } from "@/lib/api";
import { listDispatchableVehicles } from "@/lib/repositories/vehicle.repo";
import { listAssignableDrivers } from "@/lib/repositories/driver.repo";

/**
 * Assignable-only options for the dispatch dropdowns (R2/R3). RETIRED, IN_SHOP,
 * ON_TRIP vehicles and expired/suspended/busy drivers never appear here — that's
 * the first layer of rule enforcement (the service re-checks at dispatch time).
 */
export async function GET() {
  try {
    await requireApiAccess("trips", "write");
    const [vehicles, drivers] = await Promise.all([
      listDispatchableVehicles(),
      listAssignableDrivers(),
    ]);
    return NextResponse.json({ vehicles, drivers });
  } catch (e) {
    return errorResponse(e);
  }
}
