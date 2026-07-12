import { queryOne } from "@/lib/db/query";
import type { UserRow } from "@/types/db";

export async function findUserByEmail(email: string): Promise<UserRow | null> {
  // CITEXT makes this case-insensitive at the DB level; we also trim in the schema.
  return queryOne<UserRow>(
    `SELECT * FROM users WHERE email = $1 AND is_active = TRUE`,
    [email],
  );
}

export async function findUserById(id: string): Promise<UserRow | null> {
  return queryOne<UserRow>(`SELECT * FROM users WHERE id = $1`, [id]);
}
