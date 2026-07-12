import { NextResponse } from "next/server";
import { parseBody, errorResponse, requireApiAccess } from "@/lib/api";
import { completeTripSchema } from "@/lib/validators/trip.schema";
import { completeTrip } from "@/lib/services/trip.service";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Ctx) {
  try {
    const session = await requireApiAccess("trips", "write");
    const { id } = await params;
    const input = await parseBody(req, completeTripSchema);
    const trip = await completeTrip(
      id,
      {
        end_odometer: input.end_odometer,
        fuel_consumed: input.fuel_consumed ?? null,
        actual_distance: input.actual_distance ?? null,
      },
      session.sub,
    );
    return NextResponse.json({ trip });
  } catch (e) {
    return errorResponse(e);
  }
}
