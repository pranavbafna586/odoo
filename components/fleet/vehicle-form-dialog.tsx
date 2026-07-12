"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, SelectField } from "@/components/shared/form-field";
import { VEHICLE_TYPES } from "@/types/domain";
import type { Vehicle } from "@/types/db";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  vehicle?: Vehicle | null; // present = edit mode
  onSaved: (v: Vehicle) => void;
}

const EMPTY = {
  registration_number: "",
  name: "",
  model: "",
  type: "VAN",
  max_load_capacity: "",
  odometer: "",
  acquisition_cost: "",
  region: "",
};

export function VehicleFormDialog({ open, onOpenChange, vehicle, onSaved }: Props) {
  const editing = !!vehicle;
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setErrors({});
      setForm(
        vehicle
          ? {
              registration_number: vehicle.registration_number,
              name: vehicle.name,
              model: vehicle.model ?? "",
              type: vehicle.type,
              max_load_capacity: String(vehicle.max_load_capacity),
              odometer: String(vehicle.odometer),
              acquisition_cost: String(vehicle.acquisition_cost),
              region: vehicle.region ?? "",
            }
          : EMPTY,
      );
    }
  }, [open, vehicle]);

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function save() {
    setSaving(true);
    setErrors({});
    try {
      const payload = {
        ...(editing ? {} : { registration_number: form.registration_number }),
        name: form.name,
        model: form.model,
        type: form.type,
        max_load_capacity: form.max_load_capacity,
        odometer: form.odometer || 0,
        acquisition_cost: form.acquisition_cost || 0,
        region: form.region,
      };
      const res = await fetch(
        editing ? `/api/vehicles/${vehicle!.id}` : "/api/vehicles",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        // Field-level error (e.g. duplicate reg-no) lands on the right input.
        if (data.field) setErrors({ [data.field]: data.error });
        else if (data.fieldErrors)
          setErrors(Object.fromEntries(Object.entries(data.fieldErrors).map(([k, v]) => [k, (v as string[])[0]])));
        else toast.error(data.error ?? "Save failed");
        return;
      }
      toast.success(editing ? "Vehicle updated" : "Vehicle registered");
      onSaved(data.vehicle);
      onOpenChange(false);
    } catch {
      toast.error("Network error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit vehicle" : "Register vehicle"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Update vehicle details. Status changes happen through trips and maintenance."
              : "Add a vehicle to the fleet. Registration number must be unique."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field
            label="Registration No."
            htmlFor="reg"
            error={errors.registration_number}
            className="col-span-2"
          >
            <Input
              id="reg"
              value={form.registration_number}
              onChange={(e) => set("registration_number", e.target.value)}
              disabled={editing}
              aria-invalid={!!errors.registration_number}
              placeholder="MH12-VAN-0007"
            />
          </Field>

          <Field label="Name" htmlFor="name" error={errors.name}>
            <Input id="name" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="VAN-07" aria-invalid={!!errors.name} />
          </Field>
          <Field label="Model" htmlFor="model" error={errors.model}>
            <Input id="model" value={form.model} onChange={(e) => set("model", e.target.value)} placeholder="Tata Ace" />
          </Field>

          <Field label="Type" htmlFor="type">
            <SelectField
              id="type"
              value={form.type}
              onChange={(v) => set("type", v)}
              options={VEHICLE_TYPES.map((t) => ({ value: t, label: t }))}
            />
          </Field>
          <Field label="Capacity (kg)" htmlFor="cap" error={errors.max_load_capacity}>
            <Input id="cap" type="number" min="0" step="0.01" value={form.max_load_capacity} onChange={(e) => set("max_load_capacity", e.target.value)} aria-invalid={!!errors.max_load_capacity} />
          </Field>

          <Field label="Odometer (km)" htmlFor="odo" error={errors.odometer}>
            <Input id="odo" type="number" min="0" step="0.01" value={form.odometer} onChange={(e) => set("odometer", e.target.value)} />
          </Field>
          <Field label="Acquisition cost (₹)" htmlFor="acq" error={errors.acquisition_cost}>
            <Input id="acq" type="number" min="0" step="0.01" value={form.acquisition_cost} onChange={(e) => set("acquisition_cost", e.target.value)} />
          </Field>

          <Field label="Region" htmlFor="region" className="col-span-2">
            <Input id="region" value={form.region} onChange={(e) => set("region", e.target.value)} placeholder="West" />
          </Field>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="animate-spin" />}
            {editing ? "Save changes" : "Register vehicle"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
