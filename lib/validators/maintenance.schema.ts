import { z } from "zod";

export const createMaintenanceSchema = z.object({
  vehicle_id: z.string().uuid("Select a vehicle"),
  service_type: z.string().trim().min(1, "Service type is required").max(80),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  cost: z.coerce.number().nonnegative("Cost must be zero or more").default(0),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date").optional(),
  status: z.enum(["SCHEDULED", "IN_PROGRESS"]),
  performed_by: z.string().trim().max(80).optional().or(z.literal("")),
});

export type CreateMaintenanceForm = z.infer<typeof createMaintenanceSchema>;
