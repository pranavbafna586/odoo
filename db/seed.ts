/**
 * Seed = demo props. Each bad-state record exists so a rule can be shown firing
 * on stage. Also seeds ~6 months of completed trips / fuel / maintenance so the
 * analytics dashboard looks like a real company, not one data point.
 *
 * Idempotent-ish: reset.ts drops the schema first, so this always runs clean.
 */
import { config } from "dotenv";
import { Client } from "pg";
import bcrypt from "bcryptjs";

config({ path: ".env.local" });

// Deterministic PRNG so the demo dataset is identical every reset.
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(42);
const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
const between = (min: number, max: number) => min + rand() * (max - min);
const round2 = (n: number) => Math.round(n * 100) / 100;

export async function seed(client: Client) {
  const passwordHash = await bcrypt.hash("demo1234", 10);

  // ---- USERS (one per role) ----
  const users = [
    ["admin@transitops.in", "Aarav Admin", "ADMIN"],
    ["fleet@transitops.in", "Farah Fleet", "FLEET_MANAGER"],
    ["dispatch@transitops.in", "Dev Dispatcher", "DISPATCHER"],
    ["safety@transitops.in", "Sana Safety", "SAFETY_OFFICER"],
    ["finance@transitops.in", "Fiona Finance", "FINANCIAL_ANALYST"],
  ] as const;
  const userIds: Record<string, string> = {};
  for (const [email, name, role] of users) {
    const { rows } = await client.query(
      `INSERT INTO users (email, password_hash, full_name, role)
       VALUES ($1,$2,$3,$4) RETURNING id`,
      [email, passwordHash, name, role],
    );
    userIds[role] = rows[0].id;
  }

  // ---- VEHICLES (7) — see §9 table. Bad states prove R2/R4. ----
  const vehicleSpecs = [
    ["MH12-VAN-0005", "VAN-05", "Tata Ace", "VAN", 500, 42000, 850000, "West", "AVAILABLE"],
    ["MH12-TRK-0011", "TRUCK-11", "Ashok Leyland 1920", "TRUCK", 5000, 128000, 3200000, "West", "AVAILABLE"],
    ["MH12-MIN-0003", "MINI-03", "Mahindra Jeeto", "MINI", 1000, 61000, 620000, "North", "IN_SHOP"],
    ["MH12-VAN-0009", "VAN-09", "Tata Ace", "VAN", 750, 210000, 780000, "West", "RETIRED"],
    ["MH12-TRK-0004", "TRUCK-04", "Eicher Pro 2049", "TRUCK", 5000, 96000, 2900000, "South", "ON_TRIP"],
    ["MH12-MIN-0008", "MINI-08", "Mahindra Jeeto", "MINI", 800, 33000, 640000, "East", "AVAILABLE"],
    ["MH12-TRL-0001", "TRAILER-01", "BharatBenz 4023", "TRAILER", 12000, 154000, 5400000, "West", "AVAILABLE"],
  ] as const;
  const vids: Record<string, string> = {};
  for (const [reg, name, model, type, cap, odo, acq, region, status] of vehicleSpecs) {
    const { rows } = await client.query(
      `INSERT INTO vehicles (registration_number, name, model, type, max_load_capacity, odometer, acquisition_cost, region, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [reg, name, model, type, cap, odo, acq, region, status],
    );
    vids[name] = rows[0].id;
  }

  // ---- DRIVERS (5) — John EXPIRED, Suresh SUSPENDED, Priya ON_TRIP prove R3/R4. ----
  const driverSpecs = [
    ["Alex Fernandes", "DL-2019-0451123", "HMV", "2028-12-31", "+91 98200 11223", 96, "AVAILABLE"],
    ["John Mathew", "DL-2015-0088771", "LMV", "2025-03-01", "+91 98200 44556", 71, "AVAILABLE"], // EXPIRED (hard-coded past)
    ["Priya Nair", "DL-2020-0332210", "MGV", "2027-08-31", "+91 98200 77889", 88, "ON_TRIP"],
    ["Suresh Kumar", "DL-2018-0199002", "TRAILER", "2027-01-31", "+91 98200 33445", 54, "SUSPENDED"],
    ["Meena Iyer", "DL-2021-0556677", "LMV", "2029-06-30", "+91 98200 66778", 92, "AVAILABLE"],
  ] as const;
  const dids: Record<string, string> = {};
  for (const [name, lic, cat, exp, contact, score, status] of driverSpecs) {
    const { rows } = await client.query(
      `INSERT INTO drivers (full_name, license_number, license_category, license_expiry_date, contact_number, safety_score, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [name, lic, cat, exp, contact, score, status],
    );
    dids[name] = rows[0].id;
  }

  // ---- One ACTIVE dispatched trip so TRUCK-04 + Priya are legitimately busy (R4). ----
  await client.query(
    `INSERT INTO trips (trip_code, source, destination, vehicle_id, driver_id, cargo_weight, planned_distance, revenue, status, dispatched_at, start_odometer, created_by)
     VALUES ('TR000', 'Mumbai Depot', 'Pune Hub', $1, $2, 3200, 148, 42000, 'DISPATCHED', now() - interval '3 hours', 96000, $3)`,
    [vids["TRUCK-04"], dids["Priya Nair"], userIds["DISPATCHER"]],
  );

  // ---- 6 MONTHS of completed history across dispatchable vehicles ----
  const historyVehicles = ["VAN-05", "TRUCK-11", "MINI-08", "TRAILER-01"];
  const historyDrivers = ["Alex Fernandes", "Priya Nair", "Meena Iyer"];
  const routes = [
    ["Mumbai Depot", "Nashik DC", 165],
    ["Mumbai Depot", "Pune Hub", 148],
    ["Pune Hub", "Kolhapur Yard", 232],
    ["Mumbai Depot", "Surat Terminal", 284],
    ["Nashik DC", "Aurangabad Depot", 189],
    ["Mumbai Depot", "Nagpur Hub", 811],
  ] as const;
  const services = ["Oil Change", "Brake Inspection", "Tyre Rotation", "Engine Service", "Battery Check"];

  let tripCounter = 1;
  const now = new Date();
  for (let monthsAgo = 6; monthsAgo >= 0; monthsAgo--) {
    const tripsThisMonth = 8 + Math.floor(rand() * 8); // 8–15 trips/month
    for (let i = 0; i < tripsThisMonth; i++) {
      const vName = pick(historyVehicles);
      const dName = pick(historyDrivers);
      const [src, dst, dist] = pick(routes as unknown as (readonly [string, string, number])[]);
      const day = 1 + Math.floor(rand() * 27);
      const date = new Date(now.getFullYear(), now.getMonth() - monthsAgo, day, 8, 0, 0);
      const actual = round2(dist * between(0.98, 1.12));
      const cargo = round2(between(200, 4500));
      const startOdo = round2(between(10000, 200000));
      const endOdo = round2(startOdo + actual);
      const liters = round2(actual / between(4.5, 8.5)); // km/l realistic
      const revenue = round2(actual * between(28, 55));
      const code = `TR${String(tripCounter++).padStart(3, "0")}`;

      await client.query(
        `INSERT INTO trips (trip_code, source, destination, vehicle_id, driver_id, cargo_weight, planned_distance, actual_distance, start_odometer, end_odometer, fuel_consumed, revenue, status, dispatched_at, completed_at, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'COMPLETED',$13,$14,$15)`,
        [code, src, dst, vids[vName], dids[dName], cargo, dist, actual, startOdo, endOdo, liters, revenue,
          date, new Date(date.getTime() + 6 * 3600_000), userIds["DISPATCHER"]],
      );

      // Fuel log tied to the trip.
      await client.query(
        `INSERT INTO fuel_logs (vehicle_id, driver_id, trip_id, liters, cost, odometer_reading, logged_at)
         VALUES ($1,$2,(SELECT id FROM trips WHERE trip_code=$3),$4,$5,$6,$7)`,
        [vids[vName], dids[dName], code, liters, round2(liters * between(95, 108)), endOdo, date],
      );

      // ~1 in 3 trips books an incidental expense.
      if (rand() < 0.34) {
        await client.query(
          `INSERT INTO expenses (vehicle_id, trip_id, driver_id, type, amount, description, incurred_at)
           VALUES ($1,(SELECT id FROM trips WHERE trip_code=$2),$3,$4,$5,$6,$7)`,
          [vids[vName], code, dids[dName], pick(["TOLL", "PARKING", "FINE", "MISC"]),
            round2(between(50, 900)), "Route expense", date],
        );
      }
    }

    // ~1 completed maintenance record per month, spread across vehicles.
    const mVeh = pick(historyVehicles);
    const mDate = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 10);
    await client.query(
      `INSERT INTO maintenance_logs (vehicle_id, service_type, description, cost, start_date, end_date, status, performed_by)
       VALUES ($1,$2,$3,$4,$5,$6,'COMPLETED',$7)`,
      [vids[mVeh], pick(services), "Scheduled preventive maintenance", round2(between(1500, 18000)),
        mDate, new Date(mDate.getTime() + 24 * 3600_000), "AutoCare Garage"],
    );
  }

  // Open maintenance record backing MINI-03's IN_SHOP status (R9 consistency).
  await client.query(
    `INSERT INTO maintenance_logs (vehicle_id, service_type, description, cost, status, performed_by)
     VALUES ($1,'Gearbox Overhaul','Transmission slipping under load — full teardown', 24500, 'IN_PROGRESS','AutoCare Garage')`,
    [vids["MINI-03"]],
  );

  console.log(`  → seeded ${users.length} users, ${vehicleSpecs.length} vehicles, ${driverSpecs.length} drivers`);
  console.log(`  → seeded ${tripCounter - 1} completed trips + fuel/expense/maintenance history`);
}

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    console.log("Seeding:");
    await seed(client);
    console.log("Seed complete.");
  } finally {
    await client.end();
  }
}

if (process.argv[1] && process.argv[1].endsWith("seed.ts")) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
