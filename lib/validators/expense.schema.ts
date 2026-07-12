import { z } from "zod";
import { EXPENSE_TYPES } from "@/types/domain";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date").optional();

export const createFuelSchema = z.object({
  vehicle_id: z.string().uuid("Select a vehicle"),
  driver_id: z.string().uuid().optional().or(z.literal("")),
  trip_id: z.string().uuid().optional().or(z.literal("")),
  liters: z.coerce.number().positive("Litres must be greater than 0"),
  cost: z.coerce.number().nonnegative("Cost must be zero or more"),
  odometer_reading: z.coerce.number().nonnegative().optional(),
  logged_at: dateStr,
});

export const createExpenseSchema = z.object({
  vehicle_id: z.string().uuid().optional().or(z.literal("")),
  trip_id: z.string().uuid().optional().or(z.literal("")),
  type: z.enum(EXPENSE_TYPES as [string, ...string[]]),
  amount: z.coerce.number().nonnegative("Amount must be zero or more"),
  description: z.string().trim().max(200).optional().or(z.literal("")),
  incurred_at: dateStr,
});

export type CreateFuelForm = z.infer<typeof createFuelSchema>;
export type CreateExpenseForm = z.infer<typeof createExpenseSchema>;
