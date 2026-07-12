"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, SelectField } from "@/components/shared/form-field";
import { RBAC_MATRIX } from "@/lib/auth/rbac";
import type { Resource } from "@/lib/auth/rbac";
import { ROLE_LABELS, USER_ROLES } from "@/types/domain";
import { Save } from "lucide-react";
import { toast } from "sonner";

const SETTINGS_KEY = "transitops-settings";

const RESOURCES: { key: Resource; label: string }[] = [
  { key: "fleet", label: "Fleet" },
  { key: "drivers", label: "Drivers" },
  { key: "trips", label: "Trips" },
  { key: "expenses", label: "Fuel / Expenses" },
  { key: "analytics", label: "Analytics" },
  { key: "settings", label: "Settings" },
];

const DEFAULTS = { depot: "Mumbai Central Depot", currency: "INR", unit: "km" };

export function SettingsClient() {
  const [form, setForm] = useState(DEFAULTS);
  const [saved, setSaved] = useState(false);

  // General settings persist client-side (no settings table in the schema).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) setForm({ ...DEFAULTS, ...JSON.parse(raw) });
    } catch {
      /* ignore */
    }
  }, []);

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
    setSaved(false);
  }

  function save() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(form));
      setSaved(true);
      toast.success("Settings saved");
    } catch {
      toast.error("Could not save settings");
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Depot configuration and the role-based access matrix.</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        {/* General settings */}
        <section className="surface">
          <div className="surface-header">General</div>
          <div className="p-4 space-y-3">
            <Field label="Depot name" htmlFor="depot">
              <Input id="depot" value={form.depot} onChange={(e) => set("depot", e.target.value)} />
            </Field>
            <Field label="Currency" htmlFor="currency">
              <SelectField
                id="currency"
                value={form.currency}
                onChange={(v) => set("currency", v)}
                options={[
                  { value: "INR", label: "INR — Indian Rupee (₹)" },
                  { value: "USD", label: "USD — US Dollar ($)" },
                  { value: "EUR", label: "EUR — Euro (€)" },
                ]}
              />
            </Field>
            <Field label="Distance unit" htmlFor="unit">
              <SelectField
                id="unit"
                value={form.unit}
                onChange={(v) => set("unit", v)}
                options={[
                  { value: "km", label: "Kilometres (km)" },
                  { value: "mi", label: "Miles (mi)" },
                ]}
              />
            </Field>
            <Button onClick={save} className="w-full">
              <Save className="size-4" /> {saved ? "Saved" : "Save settings"}
            </Button>
            <p className="text-xs text-muted-foreground">
              Stored locally on this device. Currency and unit are display preferences.
            </p>
          </div>
        </section>

        {/* Read-only RBAC matrix */}
        <section className="surface">
          <div className="surface-header">
            <span>Role-Based Access Control</span>
            <span className="text-xs text-muted-foreground">read-only</span>
          </div>
          <div className="p-4 overflow-x-auto">
            <table className="rbac-matrix">
              <thead>
                <tr>
                  <th>Role</th>
                  {RESOURCES.map((r) => (
                    <th key={r.key}>{r.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {USER_ROLES.map((role) => (
                  <tr key={role}>
                    <td>{ROLE_LABELS[role]}</td>
                    {RESOURCES.map((r) => {
                      const access = RBAC_MATRIX[role][r.key];
                      return (
                        <td key={r.key}>
                          {access === "write" ? (
                            <span className="access-mark access-write" title="Write">✎</span>
                          ) : access === "read" ? (
                            <span className="access-mark access-read" title="Read">👁</span>
                          ) : (
                            <span className="access-mark access-none" title="No access">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex gap-4 mt-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="access-mark access-write">✎</span> Write</span>
              <span className="flex items-center gap-1.5"><span className="access-mark access-read">👁</span> Read</span>
              <span className="flex items-center gap-1.5"><span className="access-mark access-none">—</span> No access</span>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
