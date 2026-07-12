import { NextResponse } from "next/server";
import { parseBody, errorResponse, requireApiAccess } from "@/lib/api";
import { createDriverSchema } from "@/lib/validators/driver.schema";
import { listDrivers, createDriver } from "@/lib/repositories/driver.repo";
import type { LicenseCategory } from "@/types/domain";

export async function GET() {
  try {
    await requireApiAccess("drivers", "read");
    return NextResponse.json({ drivers: await listDrivers() });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    await requireApiAccess("drivers", "write");
    const input = await parseBody(req, createDriverSchema);
    const driver = await createDriver({
      full_name: input.full_name,
      license_number: input.license_number,
      license_category: input.license_category as LicenseCategory,
      license_expiry_date: input.license_expiry_date,
      contact_number: input.contact_number || null,
      safety_score: input.safety_score,
    });
    return NextResponse.json({ driver }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
