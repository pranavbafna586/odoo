import { NextResponse } from "next/server";
import { parseBody, errorResponse, requireApiAccess } from "@/lib/api";
import { createTripSchema } from "@/lib/validators/trip.schema";
import { listTrips, createDraftTrip } from "@/lib/repositories/trip.repo";
import { pool } from "@/lib/db/pool";

export async function GET() {
  try {
    await requireApiAccess("trips", "read");
    return NextResponse.json({ trips: await listTrips() });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireApiAccess("trips", "write");
    const input = await parseBody(req, createTripSchema);
    // createDraftTrip generates the trip code; pass the pool as the client.
    const trip = await createDraftTrip(
      {
        source: input.source,
        destination: input.destination,
        vehicle_id: input.vehicle_id,
        driver_id: input.driver_id,
        cargo_weight: input.cargo_weight,
        planned_distance: input.planned_distance,
        revenue: input.revenue,
        notes: input.notes || null,
        created_by: session.sub,
      },
      pool,
    );
    return NextResponse.json({ trip }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
