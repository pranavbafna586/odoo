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
import type { FuelLog } from "@/types/db";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

interface Opt { id: string; name?: string; code?: string }
interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  vehicles: Opt[];
  drivers: Opt[];
  trips: Opt[];
  onSaved: (f: FuelLog) => void;
}

const EMPTY = { vehicle_id: "", driver_id: "", trip_id: "", liters: "", cost: "", odometer_reading: "", logged_at: "" };

export function FuelFormDialog({ open, onOpenChange, vehicles, drivers, trips, onSaved }: Props) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (open) { setForm(EMPTY); setErrors({}); } }, [open]);
  function set<K extends keyof typeof form>(k: K, v: string) { setForm((f) => ({ ...f, [k]: v })); }

  async function save() {
    setSaving(true);
    setErrors({});
    try {
      const res = await fetch("/api/fuel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, odometer_reading: form.odometer_reading || undefined, logged_at: form.logged_at || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) setErrors(Object.fromEntries(Object.entries(data.fieldErrors).map(([k, v]) => [k, (v as string[])[0]])));
        else toast.error(data.error ?? "Save failed");
        return;
      }
      toast.success("Fuel logged");
      onSaved(data.fuel);
      onOpenChange(false);
    } catch { toast.error("Network error"); }
    finally { setSaving(false); }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Log fuel</DialogTitle>
          <DialogDescription>Record a fuel purchase. Optionally link it to a driver and trip.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Vehicle" htmlFor="fv" error={errors.vehicle_id} className="col-span-2">
            <SelectField id="fv" value={form.vehicle_id} onChange={(v) => set("vehicle_id", v)}
              options={[{ value: "", label: "Select a vehicle…" }, ...vehicles.map((v) => ({ value: v.id, label: v.name! }))]} />
          </Field>
          <Field label="Litres" htmlFor="fl" error={errors.liters}>
            <Input id="fl" type="number" min="0" step="0.01" value={form.liters} onChange={(e) => set("liters", e.target.value)} aria-invalid={!!errors.liters} />
          </Field>
          <Field label="Cost (₹)" htmlFor="fc" error={errors.cost}>
            <Input id="fc" type="number" min="0" step="0.01" value={form.cost} onChange={(e) => set("cost", e.target.value)} aria-invalid={!!errors.cost} />
          </Field>
          <Field label="Odometer (km)" htmlFor="fo">
            <Input id="fo" type="number" min="0" step="0.01" value={form.odometer_reading} onChange={(e) => set("odometer_reading", e.target.value)} />
          </Field>
          <Field label="Date" htmlFor="fd">
            <Input id="fd" type="date" value={form.logged_at} onChange={(e) => set("logged_at", e.target.value)} />
          </Field>
          <Field label="Driver (optional)" htmlFor="fdr">
            <SelectField id="fdr" value={form.driver_id} onChange={(v) => set("driver_id", v)}
              options={[{ value: "", label: "None" }, ...drivers.map((d) => ({ value: d.id, label: d.name! }))]} />
          </Field>
          <Field label="Trip (optional)" htmlFor="ft">
            <SelectField id="ft" value={form.trip_id} onChange={(v) => set("trip_id", v)}
              options={[{ value: "", label: "None" }, ...trips.map((t) => ({ value: t.id, label: t.code! }))]} />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving || !form.vehicle_id}>
            {saving && <Loader2 className="animate-spin" />} Log fuel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
