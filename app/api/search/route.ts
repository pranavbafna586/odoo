import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/session";
import { canView } from "@/lib/auth/rbac";
import { query } from "@/lib/db/query";
import { errorResponse } from "@/lib/api";

/**
 * Lightweight global search powering the ⌘K palette. Returns a flat list of jump
 * targets (vehicles, drivers, trips) the current role is allowed to view. Small
 * LIMITs keep it instant; the palette also lists static screen shortcuts client-side.
 */
export async function GET(req: Request) {
  try {
    const session = await requireSession();
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") ?? "").trim();
    if (!q) return NextResponse.json({ results: [] });
    const like = `%${q}%`;
    const results: { type: string; id: string; title: string; subtitle: string; href: string }[] = [];

    if (canView(session.role, "fleet")) {
      const vehicles = await query<{ id: string; name: string; registration_number: string; status: string }>(
        `SELECT id, name, registration_number, status FROM vehicles
         WHERE name ILIKE $1 OR registration_number ILIKE $1 ORDER BY name LIMIT 5`,
        [like],
      );
      for (const v of vehicles)
        results.push({ type: "Vehicle", id: v.id, title: v.name, subtitle: `${v.registration_number} · ${v.status}`, href: `/fleet?focus=${v.id}` });
    }

    if (canView(session.role, "drivers")) {
      const drivers = await query<{ id: string; full_name: string; license_number: string; status: string }>(
        `SELECT id, full_name, license_number, status FROM drivers
         WHERE full_name ILIKE $1 OR license_number ILIKE $1 ORDER BY full_name LIMIT 5`,
        [like],
      );
      for (const d of drivers)
        results.push({ type: "Driver", id: d.id, title: d.full_name, subtitle: `${d.license_number} · ${d.status}`, href: `/drivers?focus=${d.id}` });
    }

    if (canView(session.role, "trips")) {
      const trips = await query<{ id: string; trip_code: string; source: string; destination: string; status: string }>(
        `SELECT id, trip_code, source, destination, status FROM trips
         WHERE trip_code ILIKE $1 OR source ILIKE $1 OR destination ILIKE $1
         ORDER BY created_at DESC LIMIT 5`,
        [like],
      );
      for (const t of trips)
        results.push({ type: "Trip", id: t.id, title: t.trip_code, subtitle: `${t.source} → ${t.destination} · ${t.status}`, href: `/trips?focus=${t.id}` });
    }

    return NextResponse.json({ results });
  } catch (e) {
    return errorResponse(e);
  }
}
