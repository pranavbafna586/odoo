import { NextResponse } from "next/server";
import { parseBody, errorResponse, requireApiAccess } from "@/lib/api";
import { createFuelSchema } from "@/lib/validators/expense.schema";
import { listFuelLogs, createFuelLog } from "@/lib/repositories/fuel.repo";

export async function GET() {
  try {
    await requireApiAccess("expenses", "read");
    return NextResponse.json({ fuel: await listFuelLogs() });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    await requireApiAccess("expenses", "write");
    const input = await parseBody(req, createFuelSchema);
    const fuel = await createFuelLog({
      vehicle_id: input.vehicle_id,
      driver_id: input.driver_id || null,
      trip_id: input.trip_id || null,
      liters: input.liters,
      cost: input.cost,
      odometer_reading: input.odometer_reading,
      logged_at: input.logged_at,
    });
    return NextResponse.json({ fuel }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
