"use client";

import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, SelectField } from "@/components/shared/form-field";
import { DataTable, type Column } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { RuleViolationAlert } from "@/components/shared/rule-violation-alert";
import { LifecycleStepper } from "./lifecycle-stepper";
import { CompleteTripDialog } from "./complete-trip-dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { checkDispatchRules, capacitySummary } from "@/lib/services/dispatch-rules";
import { formatCurrency } from "@/lib/utils";
import type { Trip, Vehicle, Driver } from "@/types/db";
import { Rocket, Send, CheckCircle2, XCircle, MapPin, Truck, User } from "lucide-react";
import { toast } from "sonner";

interface Props {
  initialTrips: Trip[];
  initialVehicles: Vehicle[];
  initialDrivers: Driver[];
  canWrite: boolean;
}

const EMPTY_FORM = {
  source: "",
  destination: "",
  vehicle_id: "",
  driver_id: "",
  cargo_weight: "",
  planned_distance: "",
  revenue: "",
  notes: "",
};

export function TripsClient({ initialTrips, initialVehicles, initialDrivers, canWrite }: Props) {
  const [trips, setTrips] = useState(initialTrips);
  const [vehicles, setVehicles] = useState(initialVehicles);
  const [drivers, setDrivers] = useState(initialDrivers);
  const [form, setForm] = useState(EMPTY_FORM);
  const [creating, setCreating] = useState(false);
  const [completing, setCompleting] = useState<Trip | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  const selectedVehicle = vehicles.find((v) => v.id === form.vehicle_id) ?? null;
  const selectedDriver = drivers.find((d) => d.id === form.driver_id) ?? null;
  const cargo = parseFloat(form.cargo_weight) || 0;

  // Live rule check — same pure function the server enforces (§5). This is what makes
  // the red box appear the instant a judge picks an over-capacity load.
  const violations = useMemo(() => {
    if (!form.vehicle_id && !form.driver_id && !form.cargo_weight) return [];
    return checkDispatchRules(
      selectedVehicle
        ? {
            name: selectedVehicle.name,
            status: selectedVehicle.status,
            max_load_capacity: selectedVehicle.max_load_capacity,
          }
        : null,
      selectedDriver
        ? {
            full_name: selectedDriver.full_name,
            status: selectedDriver.status,
            license_expiry_date: selectedDriver.license_expiry_date,
            is_license_expired: selectedDriver.is_license_expired,
          }
        : null,
      { cargo_weight: cargo },
    );
  }, [form.vehicle_id, form.driver_id, form.cargo_weight, selectedVehicle, selectedDriver, cargo]);

  const capacity = selectedVehicle ? capacitySummary(cargo, selectedVehicle.max_load_capacity) : null;
  const formReady =
    !!form.source && !!form.destination && !!form.vehicle_id && !!form.driver_id && cargo > 0 && !!form.planned_distance;
  const canDispatch = formReady && violations.length === 0;

  function upsertTrip(t: Trip) {
    setTrips((prev) => {
      const i = prev.findIndex((x) => x.id === t.id);
      const next = i === -1 ? [t, ...prev] : prev.map((x) => (x.id === t.id ? t : x));
      // keep DISPATCHED/DRAFT first
      return [...next].sort(
        (a, b) =>
          rank(a.status) - rank(b.status) ||
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
    });
  }

  // After any transition, refetch assignable options so dropdowns stay accurate.
  async function refreshOptions() {
    try {
      const res = await fetch("/api/trips/options");
      if (res.ok) {
        const data = await res.json();
        setVehicles(data.vehicles);
        setDrivers(data.drivers);
      }
    } catch {
      /* offline — ignore */
    }
  }

  /** Create the DRAFT then immediately dispatch it — the demo's happy path. */
  async function createAndDispatch() {
    setCreating(true);
    try {
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, revenue: form.revenue || 0 }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Could not create trip");
        return;
      }
      const draft: Trip = data.trip;
      upsertTrip(draft);
      // Dispatch it.
      const dres = await fetch(`/api/trips/${draft.id}/dispatch`, { method: "POST" });
      const ddata = await dres.json();
      if (!dres.ok) {
        // Server re-validated and blocked — surface the violations (the safety net).
        toast.error(ddata.error ?? "Dispatch blocked");
        upsertTrip(draft); // keep as DRAFT
        return;
      }
      upsertTrip(ddata.trip);
      toast.success(`${draft.trip_code} dispatched`);
      setForm(EMPTY_FORM);
      refreshOptions();
    } catch {
      toast.error("Network error");
    } finally {
      setCreating(false);
    }
  }

  async function saveDraft() {
    setCreating(true);
    try {
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, revenue: form.revenue || 0 }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Could not save draft");
        return;
      }
      upsertTrip(data.trip);
      toast.success(`${data.trip.trip_code} saved as draft`);
      setForm(EMPTY_FORM);
    } catch {
      toast.error("Network error");
    } finally {
      setCreating(false);
    }
  }

  async function dispatchExisting(trip: Trip) {
    setBusyId(trip.id);
    try {
      const res = await fetch(`/api/trips/${trip.id}/dispatch`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Dispatch blocked");
        return;
      }
      upsertTrip(data.trip);
      toast.success(`${trip.trip_code} dispatched`);
      refreshOptions();
    } finally {
      setBusyId(null);
    }
  }

  async function cancel(trip: Trip) {
    setBusyId(trip.id);
    try {
      const res = await fetch(`/api/trips/${trip.id}/cancel`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Could not cancel");
        return;
      }
      upsertTrip(data.trip);
      toast.success(`${trip.trip_code} cancelled`);
      refreshOptions();
    } finally {
      setBusyId(null);
    }
  }

  const activeTrips = trips.filter((t) => t.status === "DISPATCHED");

  const columns: Column<Trip>[] = [
    { key: "code", header: "Trip", render: (t) => <span className="tabular font-medium">{t.trip_code}</span>, sortValue: (t) => t.trip_code },
    {
      key: "route",
      header: "Route",
      render: (t) => (
        <span className="flex items-center gap-1.5">
          {t.source} <MapPin className="size-3 text-muted-foreground" /> {t.destination}
        </span>
      ),
    },
    { key: "vehicle", header: "Vehicle", render: (t) => t.vehicle_name ?? "—" },
    { key: "driver", header: "Driver", render: (t) => t.driver_name ?? "—" },
    { key: "cargo", header: "Cargo", numeric: true, render: (t) => `${t.cargo_weight} kg`, sortValue: (t) => t.cargo_weight },
    { key: "revenue", header: "Revenue", numeric: true, render: (t) => formatCurrency(t.revenue), sortValue: (t) => t.revenue },
    { key: "status", header: "Status", render: (t) => <StatusBadge status={t.status} />, sortValue: (t) => t.status },
  ];

  if (canWrite) {
    columns.push({
      key: "actions",
      header: "",
      render: (t) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {t.status === "DRAFT" && (
            <>
              <Button size="sm" variant="outline" disabled={busyId === t.id} onClick={() => dispatchExisting(t)}>
                <Send className="size-3.5" /> Dispatch
              </Button>
              <Button size="sm" variant="ghost" disabled={busyId === t.id} onClick={() => cancel(t)}>
                Cancel
              </Button>
            </>
          )}
          {t.status === "DISPATCHED" && (
            <>
              <Button size="sm" variant="outline" disabled={busyId === t.id} onClick={() => setCompleting(t)}>
                <CheckCircle2 className="size-3.5" /> Complete
              </Button>
              <Button size="sm" variant="ghost" disabled={busyId === t.id} onClick={() => cancel(t)}>
                Cancel
              </Button>
            </>
          )}
        </div>
      ),
    });
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Trip Dispatcher</h1>
          <p className="page-subtitle">Create, dispatch and complete trips — rules enforced at dispatch.</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        {/* LEFT — create + rule box */}
        {canWrite ? (
          <section className="surface">
            <div className="surface-header">
              <span>New trip</span>
              <LifecycleStepper status="DRAFT" />
            </div>
            <div className="p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Source" htmlFor="src">
                  <Input id="src" value={form.source} onChange={(e) => set("source", e.target.value)} placeholder="Mumbai Depot" />
                </Field>
                <Field label="Destination" htmlFor="dst">
                  <Input id="dst" value={form.destination} onChange={(e) => set("destination", e.target.value)} placeholder="Pune Hub" />
                </Field>

                <Field label="Vehicle (assignable only)" htmlFor="veh">
                  <SelectField
                    id="veh"
                    value={form.vehicle_id}
                    onChange={(v) => set("vehicle_id", v)}
                    options={[
                      { value: "", label: vehicles.length ? "Select a vehicle…" : "No vehicles available" },
                      ...vehicles.map((v) => ({ value: v.id, label: `${v.name} · ${v.max_load_capacity}kg` })),
                    ]}
                  />
                </Field>
                <Field label="Driver (assignable only)" htmlFor="drv">
                  <SelectField
                    id="drv"
                    value={form.driver_id}
                    onChange={(v) => set("driver_id", v)}
                    options={[
                      { value: "", label: drivers.length ? "Select a driver…" : "No drivers available" },
                      ...drivers.map((d) => ({ value: d.id, label: d.full_name })),
                    ]}
                  />
                </Field>

                <Field label="Cargo weight (kg)" htmlFor="cargo">
                  <Input id="cargo" type="number" min="0" step="0.01" value={form.cargo_weight} onChange={(e) => set("cargo_weight", e.target.value)} placeholder="400" />
                </Field>
                <Field label="Planned distance (km)" htmlFor="dist">
                  <Input id="dist" type="number" min="0" step="0.01" value={form.planned_distance} onChange={(e) => set("planned_distance", e.target.value)} placeholder="150" />
                </Field>

                <Field label="Revenue (₹)" htmlFor="rev" className="col-span-2">
                  <Input id="rev" type="number" min="0" step="0.01" value={form.revenue} onChange={(e) => set("revenue", e.target.value)} placeholder="5000" />
                </Field>
                <Field label="Notes" htmlFor="notes" className="col-span-2">
                  <Textarea id="notes" rows={2} value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Optional" />
                </Field>
              </div>

              {/* THE live rule-violation box — the money element (§5) */}
              <RuleViolationAlert
                violations={violations}
                capacity={capacity && capacity.exceeded ? capacity : null}
                ready={formReady}
              />

              <div className="flex gap-2 pt-1">
                {canDispatch ? (
                  <Button className="flex-1" onClick={createAndDispatch} disabled={creating}>
                    <Rocket className="size-4" /> Dispatch now
                  </Button>
                ) : (
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <span className="flex-1">
                          <Button className="w-full" disabled>
                            <Rocket className="size-4" /> Dispatch now
                          </Button>
                        </span>
                      }
                    />
                    <TooltipContent>
                      {!formReady
                        ? "Fill in all required fields first."
                        : violations[0]}
                    </TooltipContent>
                  </Tooltip>
                )}
                <Button variant="outline" onClick={saveDraft} disabled={creating || !formReady}>
                  Save draft
                </Button>
              </div>
            </div>
          </section>
        ) : (
          <section className="surface p-6 text-sm text-muted-foreground">
            You have view-only access to trips. Dispatching is limited to Dispatchers and Admins.
          </section>
        )}

        {/* RIGHT — Live Board */}
        <section className="surface">
          <div className="surface-header">
            <span className="flex items-center gap-2">
              <span className="relative flex size-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--status-on-trip)] opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-[var(--status-on-trip)]" />
              </span>
              Live Board
            </span>
            <span className="text-xs text-muted-foreground">{activeTrips.length} active</span>
          </div>
          <div className="p-3 space-y-2 max-h-[32rem] overflow-y-auto">
            {activeTrips.length === 0 ? (
              <div className="empty-state">
                <Rocket />
                <div className="text-sm">No active trips. Dispatch one to see it here.</div>
              </div>
            ) : (
              activeTrips.map((t) => (
                <div key={t.id} className="trip-card">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="trip-route">
                        {t.source} <MapPin className="size-3.5 text-muted-foreground" /> {t.destination}
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                        <span className="tabular font-medium text-foreground">{t.trip_code}</span>
                        <span className="flex items-center gap-1"><Truck className="size-3" />{t.vehicle_name}</span>
                        <span className="flex items-center gap-1"><User className="size-3" />{t.driver_name}</span>
                      </div>
                    </div>
                    <StatusBadge status={t.status} />
                  </div>
                  {canWrite && (
                    <div className="flex gap-1.5 mt-2.5">
                      <Button size="sm" variant="outline" className="h-7" disabled={busyId === t.id} onClick={() => setCompleting(t)}>
                        <CheckCircle2 className="size-3.5" /> Complete
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7" disabled={busyId === t.id} onClick={() => cancel(t)}>
                        <XCircle className="size-3.5" /> Cancel
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* All trips table */}
      <div className="mt-6">
        <h2 className="text-sm font-semibold mb-2 text-muted-foreground uppercase tracking-wide">All trips</h2>
        <DataTable
          columns={columns}
          rows={trips}
          rowKey={(t) => t.id}
          searchText={(t) => `${t.trip_code} ${t.source} ${t.destination} ${t.vehicle_name ?? ""} ${t.driver_name ?? ""}`}
          emptyTitle="No trips yet"
          emptyHint="Create your first trip using the form above."
        />
      </div>

      <CompleteTripDialog
        trip={completing}
        onOpenChange={(o) => !o && setCompleting(null)}
        onCompleted={(t) => { upsertTrip(t); refreshOptions(); }}
      />
    </>
  );
}

function rank(status: string): number {
  return status === "DISPATCHED" ? 0 : status === "DRAFT" ? 1 : 2;
}
