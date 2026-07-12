import { NextResponse } from "next/server";
import { errorResponse, requireApiAccess } from "@/lib/api";
import { dispatchTrip } from "@/lib/services/trip.service";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Ctx) {
  try {
    const session = await requireApiAccess("trips", "write");
    const { id } = await params;
    const trip = await dispatchTrip(id, session.sub);
    return NextResponse.json({ trip });
  } catch (e) {
    return errorResponse(e);
  }
}
