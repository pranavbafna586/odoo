/**
 * checkDispatchRules — a PURE function returning human-readable violation strings.
 * The single source of truth for "can this trip be dispatched?", called in 3 places:
 *   1. dispatchTrip() service, against freshly-locked rows (the REAL enforcement).
 *   2. The dispatch form, live, to render the red violation box (§5).
 *   3. Unit-testable in isolation.
 *
 * No I/O, no DB — takes plain shapes so it runs identically on client and server.
 * Messages carry SPECIFIC NUMBERS ("exceeded by 200 kg"), never "Invalid input".
 */

export interface DispatchVehicle {
  name: string;
  status: string; // vehicle_status
  max_load_capacity: number;
  has_open_maintenance?: boolean; // belt-and-braces (R2/§5)
}

export interface DispatchDriver {
  full_name: string;
  status: string; // driver_status
  license_expiry_date: string; // 'YYYY-MM-DD'
  is_license_expired?: boolean; // precomputed against CURRENT_DATE when available
}

export interface DispatchTrip {
  cargo_weight: number;
}

function licenseExpired(driver: DispatchDriver, today: Date): boolean {
  if (typeof driver.is_license_expired === "boolean") return driver.is_license_expired;
  const d = new Date(driver.license_expiry_date);
  d.setHours(0, 0, 0, 0);
  const t = new Date(today);
  t.setHours(0, 0, 0, 0);
  return d.getTime() < t.getTime();
}

/**
 * Returns [] when the trip is dispatchable. Otherwise a list of specific violations.
 * `now` is injectable so the server can pin CURRENT_DATE and tests are deterministic.
 */
export function checkDispatchRules(
  vehicle: DispatchVehicle | null | undefined,
  driver: DispatchDriver | null | undefined,
  trip: DispatchTrip,
  now: Date = new Date(),
): string[] {
  const v: string[] = [];

  // ---- Vehicle rules (R2, R4) ----
  if (!vehicle) {
    v.push("Select a vehicle to dispatch.");
  } else {
    if (vehicle.status === "RETIRED")
      v.push(`${vehicle.name} is RETIRED and cannot be dispatched.`);
    else if (vehicle.status === "IN_SHOP")
      v.push(`${vehicle.name} is IN_SHOP (under maintenance) and cannot be dispatched.`);
    else if (vehicle.status === "ON_TRIP")
      v.push(`${vehicle.name} is already ON_TRIP and cannot be dispatched again.`);
    else if (vehicle.status !== "AVAILABLE")
      v.push(`${vehicle.name} is not available (status: ${vehicle.status}).`);

    if (vehicle.has_open_maintenance)
      v.push(`${vehicle.name} has an open maintenance record and cannot be dispatched.`);
  }

  // ---- Driver rules (R3, R4) ----
  if (!driver) {
    v.push("Select a driver to dispatch.");
  } else {
    if (driver.status === "SUSPENDED")
      v.push(`${driver.full_name} is SUSPENDED and cannot be assigned.`);
    else if (driver.status === "ON_TRIP")
      v.push(`${driver.full_name} is already ON_TRIP and cannot be assigned again.`);
    else if (driver.status === "OFF_DUTY")
      v.push(`${driver.full_name} is OFF_DUTY and cannot be assigned.`);

    if (licenseExpired(driver, now))
      v.push(`${driver.full_name}'s license expired on ${driver.license_expiry_date} — assignment blocked.`);
  }

  // ---- Capacity rule (R5) — the wireframe's headline violation, exact numbers ----
  if (vehicle && trip.cargo_weight > vehicle.max_load_capacity) {
    const over = Math.round((trip.cargo_weight - vehicle.max_load_capacity) * 100) / 100;
    v.push(`Capacity exceeded by ${over} kg — dispatch blocked.`);
  }

  return v;
}

/** Structured capacity info for the wireframe's 3-line box (capacity / cargo / verdict). */
export function capacitySummary(cargoWeight: number, capacity: number | null) {
  if (capacity == null) return null;
  const exceeded = cargoWeight > capacity;
  const over = Math.round((cargoWeight - capacity) * 100) / 100;
  return { capacity, cargoWeight, exceeded, over };
}
