import { z } from "zod";
import { VEHICLE_TYPES } from "@/types/domain";

const money = z.coerce.number().nonnegative("Must be zero or more");

export const createVehicleSchema = z.object({
  registration_number: z
    .string()
    .trim()
    .min(1, "Registration number is required")
    .max(32, "Too long"),
  name: z.string().trim().min(1, "Name is required").max(64),
  model: z.string().trim().max(64).optional().or(z.literal("")),
  type: z.enum(VEHICLE_TYPES as [string, ...string[]]),
  max_load_capacity: z.coerce.number().positive("Capacity must be greater than 0"),
  odometer: money.default(0),
  acquisition_cost: money.default(0),
  region: z.string().trim().max(64).optional().or(z.literal("")),
});

export const updateVehicleSchema = createVehicleSchema.partial().omit({
  registration_number: true, // reg-no is immutable — it's the vehicle's identity (R1)
});

export type CreateVehicleForm = z.infer<typeof createVehicleSchema>;
export type UpdateVehicleForm = z.infer<typeof updateVehicleSchema>;
