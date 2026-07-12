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
import { LICENSE_CATEGORIES } from "@/types/domain";
import type { Driver } from "@/types/db";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  driver?: Driver | null;
  onSaved: (d: Driver) => void;
}

const EMPTY = {
  full_name: "",
  license_number: "",
  license_category: "LMV",
  license_expiry_date: "",
  contact_number: "",
  safety_score: "100",
  status: "AVAILABLE",
};

export function DriverFormDialog({ open, onOpenChange, driver, onSaved }: Props) {
  const editing = !!driver;
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setErrors({});
      setForm(
        driver
          ? {
              full_name: driver.full_name,
              license_number: driver.license_number,
              license_category: driver.license_category,
              license_expiry_date: String(driver.license_expiry_date).slice(0, 10),
              contact_number: driver.contact_number ?? "",
              safety_score: String(driver.safety_score),
              status: driver.status === "ON_TRIP" ? "AVAILABLE" : driver.status,
            }
          : EMPTY,
      );
    }
  }, [open, driver]);

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function save() {
    setSaving(true);
    setErrors({});
    try {
      const payload: Record<string, unknown> = {
        full_name: form.full_name,
        license_number: form.license_number,
        license_category: form.license_category,
        license_expiry_date: form.license_expiry_date,
        contact_number: form.contact_number,
        safety_score: form.safety_score,
      };
      // status only settable in edit mode, and never for ON_TRIP drivers.
      if (editing && driver!.status !== "ON_TRIP") payload.status = form.status;

      const res = await fetch(editing ? `/api/drivers/${driver!.id}` : "/api/drivers", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.field) setErrors({ [data.field]: data.error });
        else if (data.fieldErrors)
          setErrors(Object.fromEntries(Object.entries(data.fieldErrors).map(([k, v]) => [k, (v as string[])[0]])));
        else toast.error(data.error ?? "Save failed");
        return;
      }
      toast.success(editing ? "Driver updated" : "Driver added");
      onSaved(data.driver);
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
          <DialogTitle>{editing ? "Edit driver" : "Add driver"}</DialogTitle>
          <DialogDescription>
            Expired license or Suspended status blocks the driver from trip assignment.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Full name" htmlFor="fn" error={errors.full_name} className="col-span-2">
            <Input id="fn" value={form.full_name} onChange={(e) => set("full_name", e.target.value)} aria-invalid={!!errors.full_name} />
          </Field>
          <Field label="License number" htmlFor="ln" error={errors.license_number}>
            <Input id="ln" value={form.license_number} onChange={(e) => set("license_number", e.target.value)} aria-invalid={!!errors.license_number} placeholder="DL-2024-0000000" />
          </Field>
          <Field label="Category" htmlFor="lc">
            <SelectField id="lc" value={form.license_category} onChange={(v) => set("license_category", v)} options={LICENSE_CATEGORIES.map((c) => ({ value: c, label: c }))} />
          </Field>
          <Field label="License expiry" htmlFor="le" error={errors.license_expiry_date}>
            <Input id="le" type="date" value={form.license_expiry_date} onChange={(e) => set("license_expiry_date", e.target.value)} aria-invalid={!!errors.license_expiry_date} />
          </Field>
          <Field label="Contact" htmlFor="ct" error={errors.contact_number}>
            <Input id="ct" value={form.contact_number} onChange={(e) => set("contact_number", e.target.value)} placeholder="+91 98200 00000" />
          </Field>
          <Field label="Safety score (0–100)" htmlFor="ss" error={errors.safety_score}>
            <Input id="ss" type="number" min="0" max="100" value={form.safety_score} onChange={(e) => set("safety_score", e.target.value)} />
          </Field>
          {editing && driver!.status !== "ON_TRIP" && (
            <Field label="Status" htmlFor="st">
              <SelectField
                id="st"
                value={form.status}
                onChange={(v) => set("status", v)}
                options={[
                  { value: "AVAILABLE", label: "Available" },
                  { value: "OFF_DUTY", label: "Off Duty" },
                  { value: "SUSPENDED", label: "Suspended" },
                ]}
              />
            </Field>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="animate-spin" />}
            {editing ? "Save changes" : "Add driver"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
