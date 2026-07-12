/**
 * Expense SQL. Joins vehicle/trip/driver labels. Expenses feed operational cost
 * analytics (TOLL/PARKING/FINE/MISC).
 */
import { query, queryOne } from "@/lib/db/query";
import { num } from "@/lib/utils";
import type { ExpenseRow, Expense } from "@/types/db";

type ExpenseJoinRow = ExpenseRow & {
  vehicle_name: string | null;
  trip_code: string | null;
};

function mapExpense(r: ExpenseJoinRow): Expense {
  return {
    id: r.id,
    vehicle_id: r.vehicle_id,
    vehicle_name: r.vehicle_name,
    trip_id: r.trip_id,
    trip_code: r.trip_code,
    driver_id: r.driver_id,
    type: r.type,
    amount: num(r.amount),
    description: r.description,
    incurred_at: r.incurred_at,
    created_at: r.created_at,
  };
}

const SELECT_EXPENSE = `
  SELECT e.*, v.name AS vehicle_name, t.trip_code
  FROM expenses e
  LEFT JOIN vehicles v ON v.id = e.vehicle_id
  LEFT JOIN trips    t ON t.id = e.trip_id`;

export async function listExpenses(): Promise<Expense[]> {
  const rows = await query<ExpenseJoinRow>(`${SELECT_EXPENSE} ORDER BY e.incurred_at DESC, e.created_at DESC`);
  return rows.map(mapExpense);
}

export async function totalExpenses(): Promise<number> {
  const row = await queryOne<{ total: string }>(
    `SELECT COALESCE(SUM(amount), 0)::text AS total FROM expenses`,
  );
  return num(row?.total ?? "0");
}

export interface CreateExpenseInput {
  vehicle_id?: string | null;
  trip_id?: string | null;
  driver_id?: string | null;
  type: ExpenseRow["type"];
  amount: number;
  description?: string | null;
  incurred_at?: string;
}

export async function createExpense(input: CreateExpenseInput): Promise<Expense> {
  const created = await queryOne<{ id: string }>(
    `INSERT INTO expenses (vehicle_id, trip_id, driver_id, type, amount, description, incurred_at)
     VALUES ($1,$2,$3,$4,$5,$6,COALESCE($7, CURRENT_DATE))
     RETURNING id`,
    [
      input.vehicle_id ?? null,
      input.trip_id ?? null,
      input.driver_id ?? null,
      input.type,
      input.amount,
      input.description ?? null,
      input.incurred_at ?? null,
    ],
  );
  const row = await queryOne<ExpenseJoinRow>(`${SELECT_EXPENSE} WHERE e.id = $1`, [created!.id]);
  return mapExpense(row!);
}
