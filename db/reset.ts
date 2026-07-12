/**
 * Nukes and rebuilds the database from scratch. Safe to run any number of times.
 * DROP SCHEMA public CASCADE → CREATE SCHEMA → run all migrations → seed.
 * This is the command judges will run most today.
 */
import { config } from "dotenv";
import { Client } from "pg";
import { runMigrations } from "./migrate";
import { seed } from "./seed";

config({ path: ".env.local" });

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    console.log("Dropping schema public ...");
    await client.query("DROP SCHEMA IF EXISTS public CASCADE;");
    await client.query("CREATE SCHEMA public;");
    console.log("Running migrations:");
    await runMigrations(client);
    console.log("Seeding:");
    await seed(client);
    console.log("\n✔ Reset complete. Database is ready.");
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
