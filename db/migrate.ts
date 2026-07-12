/**
 * Runs db/migrations/*.sql in filename order. Idempotent: every migration uses
 * IF NOT EXISTS / DO-block guards, so re-running is a no-op.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import { Client } from "pg";

config({ path: ".env.local" });

const MIGRATIONS_DIR = join(process.cwd(), "db", "migrations");

export async function runMigrations(client: Client) {
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    const sql = readFileSync(join(MIGRATIONS_DIR, file), "utf8");
    process.stdout.write(`  → ${file} ... `);
    await client.query(sql);
    process.stdout.write("ok\n");
  }
}

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    console.log("Running migrations:");
    await runMigrations(client);
    console.log("Migrations complete.");
  } finally {
    await client.end();
  }
}

// Run only when invoked directly (not when imported by reset.ts).
if (process.argv[1] && process.argv[1].endsWith("migrate.ts")) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
