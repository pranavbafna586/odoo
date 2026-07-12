import { z } from "zod";
import { LICENSE_CATEGORIES } from "@/types/domain";

// A YYYY-MM-DD date string (from <input type="date">).
const dateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date");

export const createDriverSchema = z.object({
  full_name: z.string().trim().min(1, "Name is required").max(64),
  license_number: z.string().trim().min(1, "License number is required").max(32),
  license_category: z.enum(LICENSE_CATEGORIES as [string, ...string[]]),
  license_expiry_date: dateStr,
  contact_number: z.string().trim().max(24).optional().or(z.literal("")),
  safety_score: z.coerce.number().int().min(0).max(100).default(100),
});

export const updateDriverSchema = createDriverSchema.partial().extend({
  // Only OFF_DUTY / SUSPENDED / AVAILABLE are admin-settable; ON_TRIP is lifecycle-owned.
  status: z.enum(["AVAILABLE", "OFF_DUTY", "SUSPENDED"]).optional(),
});

export type CreateDriverForm = z.infer<typeof createDriverSchema>;
export type UpdateDriverForm = z.infer<typeof updateDriverSchema>;
