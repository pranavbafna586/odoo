/**
 * Singleton pg.Pool. Next.js dev mode reloads modules on every edit (HMR); without
 * stashing the pool on globalThis we would leak a new pool per reload and exhaust
 * Postgres connections within minutes. This pattern survives HMR.
 */
import { Pool, types } from "pg";

// pg parses DATE (OID 1082) into a JS Date at LOCAL midnight, which an IST offset
// shifts back a day when serialised to UTC (e.g. 2028-12-31 → ...12-30T18:30Z) — the
// exact timezone bug §11 warns about. Force DATE to stay a raw 'YYYY-MM-DD' string.
// This is global to the process; register once at module load.
types.setTypeParser(1082, (v) => v);

declare global {
  // eslint-disable-next-line no-var
  var __transitopsPool: Pool | undefined;
}

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
  }
  const pool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    // Local Postgres over localhost — no SSL. Everything runs offline.
  });
  // NUMERIC(12,2) comes back from pg as a string to preserve precision. We parse to
  // number at the API boundary (see mapMoneyRow / repositories), never with pg type
  // parsers, so we keep full control and never silently lose precision on big values.
  return pool;
}

export const pool: Pool = globalThis.__transitopsPool ?? createPool();

if (process.env.NODE_ENV !== "production") {
  globalThis.__transitopsPool = pool;
}
