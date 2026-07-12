import { NextResponse } from "next/server";
import { parseBody, errorResponse, requireApiAccess } from "@/lib/api";
import { createExpenseSchema } from "@/lib/validators/expense.schema";
import { listExpenses, createExpense } from "@/lib/repositories/expense.repo";
import type { ExpenseType } from "@/types/domain";

export async function GET() {
  try {
    await requireApiAccess("expenses", "read");
    return NextResponse.json({ expenses: await listExpenses() });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    await requireApiAccess("expenses", "write");
    const input = await parseBody(req, createExpenseSchema);
    const expense = await createExpense({
      vehicle_id: input.vehicle_id || null,
      trip_id: input.trip_id || null,
      type: input.type as ExpenseType,
      amount: input.amount,
      description: input.description || null,
      incurred_at: input.incurred_at,
    });
    return NextResponse.json({ expense }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
