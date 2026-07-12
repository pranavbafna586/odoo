import { z } from "zod";

export const createTripSchema = z.object({
  source: z.string().trim().min(1, "Source is required").max(80),
  destination: z.string().trim().min(1, "Destination is required").max(80),
  vehicle_id: z.string().uuid("Select a vehicle"),
  driver_id: z.string().uuid("Select a driver"),
  cargo_weight: z.coerce.number().positive("Cargo weight must be greater than 0"),
  planned_distance: z.coerce.number().positive("Planned distance must be greater than 0"),
  revenue: z.coerce.number().nonnegative("Revenue must be zero or more").default(0),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const completeTripSchema = z.object({
  end_odometer: z.coerce.number().nonnegative("End odometer must be zero or more"),
  fuel_consumed: z.coerce.number().positive("Fuel must be greater than 0").optional(),
  actual_distance: z.coerce.number().positive().optional(),
});

export type CreateTripForm = z.infer<typeof createTripSchema>;
export type CompleteTripForm = z.infer<typeof completeTripSchema>;
