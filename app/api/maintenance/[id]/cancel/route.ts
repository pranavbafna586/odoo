import { NextResponse } from "next/server";
import { errorResponse, requireApiAccess } from "@/lib/api";
import { cancelMaintenance } from "@/lib/services/maintenance.service";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Ctx) {
  try {
    const session = await requireApiAccess("fleet", "write");
    const { id } = await params;
    const record = await cancelMaintenance(id, session.sub);
    return NextResponse.json({ maintenance: record });
  } catch (e) {
    return errorResponse(e);
  }
}
