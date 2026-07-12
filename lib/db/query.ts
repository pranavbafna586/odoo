/**
 * Thin query layer over the pool. Everything is parameterized ($1, $2) — we never
 * interpolate a value into SQL, so SQL injection is structurally impossible.
 *
 * All errors pass through mapPgError so callers get typed AppErrors, not raw PG.
 */
import type { Pool, PoolClient, QueryResultRow } from "pg";
import { pool } from "./pool";
import { mapPgError } from "./errors";

/** Anything that can run a query: the pool, or a client inside a transaction. */
export type Queryable = Pool | PoolClient;

function rethrow(e: unknown): never {
  const mapped = mapPgError(e);
  throw mapped ?? e;
}

/** Run a query, return all rows. */
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
  client: Queryable = pool,
): Promise<T[]> {
  try {
    const res = await client.query<T>(text, params as never[]);
    return res.rows;
  } catch (e) {
    rethrow(e);
  }
}

/** Run a query, return the first row or null. */
export async function queryOne<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
  client: Queryable = pool,
): Promise<T | null> {
  const rows = await query<T>(text, params, client);
  return rows[0] ?? null;
}

/**
 * Run `fn` inside a transaction. BEGIN → fn → COMMIT, or ROLLBACK on any throw.
 * The transition layer (§5) uses this for every status change: all rows move, or
 * none do. The client is passed to fn so every query joins the same transaction.
 */
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK");
    rethrow(e);
  } finally {
    client.release();
  }
}

/**
 * SELECT ... FOR UPDATE a single row by id, inside a transaction. Locks the row so a
 * concurrent dispatcher blocks here until we COMMIT — the core of R4's race safety.
 * Table name is a hard-coded literal at every call site, never user input.
 */
export async function lockRow<T extends QueryResultRow = QueryResultRow>(
  client: PoolClient,
  table: "vehicles" | "drivers" | "trips" | "maintenance_logs",
  id: string,
): Promise<T | null> {
  const res = await client.query<T>(
    `SELECT * FROM ${table} WHERE id = $1 FOR UPDATE`,
    [id],
  );
  return res.rows[0] ?? null;
}
