import { NextResponse } from "next/server";
import { parseBody, errorResponse, requireApiAccess } from "@/lib/api";
import { updateDriverSchema } from "@/lib/validators/driver.schema";
import { getDriver, updateDriver, deleteDriver } from "@/lib/repositories/driver.repo";
import { NotFoundError, RuleViolationError } from "@/lib/errors";
import type { DriverStatus, LicenseCategory } from "@/types/domain";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    await requireApiAccess("drivers", "read");
    const { id } = await params;
    const driver = await getDriver(id);
    if (!driver) throw new NotFoundError("Driver not found");
    return NextResponse.json({ driver });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    await requireApiAccess("drivers", "write");
    const { id } = await params;
    const existing = await getDriver(id);
    if (!existing) throw new NotFoundError("Driver not found");

    const input = await parseBody(req, updateDriverSchema);
    // Guard: an ON_TRIP driver's status is lifecycle-owned; block manual changes.
    if (input.status && existing.status === "ON_TRIP") {
      throw new RuleViolationError(
        "Driver is ON_TRIP — status is managed by the trip lifecycle and cannot be set manually.",
      );
    }
    const driver = await updateDriver(id, {
      ...input,
      license_category: input.license_category as LicenseCategory | undefined,
      status: input.status as DriverStatus | undefined,
      contact_number: input.contact_number === "" ? null : input.contact_number,
    });
    return NextResponse.json({ driver });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    await requireApiAccess("drivers", "write");
    const { id } = await params;
    const ok = await deleteDriver(id); // 23503 if referenced by trips → mapped message
    if (!ok) throw new NotFoundError("Driver not found");
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
