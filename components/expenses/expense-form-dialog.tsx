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
import { EXPENSE_TYPES } from "@/types/domain";
import type { Expense } from "@/types/db";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

interface Opt { id: string; name?: string; code?: string }
interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  vehicles: Opt[];
  trips: Opt[];
  onSaved: (e: Expense) => void;
}

const EMPTY = { vehicle_id: "", trip_id: "", type: "TOLL", amount: "", description: "", incurred_at: "" };

export function ExpenseFormDialog({ open, onOpenChange, vehicles, trips, onSaved }: Props) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (open) { setForm(EMPTY); setErrors({}); } }, [open]);
  function set<K extends keyof typeof form>(k: K, v: string) { setForm((f) => ({ ...f, [k]: v })); }

  async function save() {
    setSaving(true);
    setErrors({});
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, incurred_at: form.incurred_at || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) setErrors(Object.fromEntries(Object.entries(data.fieldErrors).map(([k, v]) => [k, (v as string[])[0]])));
        else toast.error(data.error ?? "Save failed");
        return;
      }
      toast.success("Expense added");
      onSaved(data.expense);
      onOpenChange(false);
    } catch { toast.error("Network error"); }
    finally { setSaving(false); }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add expense</DialogTitle>
          <DialogDescription>Record a toll, parking, fine or other operational expense.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Type" htmlFor="et">
            <SelectField id="et" value={form.type} onChange={(v) => set("type", v)}
              options={EXPENSE_TYPES.map((t) => ({ value: t, label: t }))} />
          </Field>
          <Field label="Amount (₹)" htmlFor="ea" error={errors.amount}>
            <Input id="ea" type="number" min="0" step="0.01" value={form.amount} onChange={(e) => set("amount", e.target.value)} aria-invalid={!!errors.amount} />
          </Field>
          <Field label="Vehicle (optional)" htmlFor="ev">
            <SelectField id="ev" value={form.vehicle_id} onChange={(v) => set("vehicle_id", v)}
              options={[{ value: "", label: "None" }, ...vehicles.map((v) => ({ value: v.id, label: v.name! }))]} />
          </Field>
          <Field label="Trip (optional)" htmlFor="etr">
            <SelectField id="etr" value={form.trip_id} onChange={(v) => set("trip_id", v)}
              options={[{ value: "", label: "None" }, ...trips.map((t) => ({ value: t.id, label: t.code! }))]} />
          </Field>
          <Field label="Date" htmlFor="ed">
            <Input id="ed" type="date" value={form.incurred_at} onChange={(e) => set("incurred_at", e.target.value)} />
          </Field>
          <Field label="Description" htmlFor="edesc" className="col-span-2">
            <Input id="edesc" value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Optional" />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving || !form.amount}>
            {saving && <Loader2 className="animate-spin" />} Add expense
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
