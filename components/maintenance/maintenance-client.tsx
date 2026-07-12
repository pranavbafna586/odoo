"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, SelectField } from "@/components/shared/form-field";
import { DataTable, type Column } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Wrench, ArrowRight, MoreHorizontal, CheckCircle2, XCircle } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Maintenance, Vehicle } from "@/types/db";
import { toast } from "sonner";

interface Props {
  initialRecords: Maintenance[];
  vehicles: Vehicle[];
  canWrite: boolean;
}

const EMPTY = {
  vehicle_id: "",
  service_type: "",
  description: "",
  cost: "",
  start_date: "",
  status: "IN_PROGRESS",
  performed_by: "",
};

export function MaintenanceClient({ initialRecords, vehicles, canWrite }: Props) {
  const [records, setRecords] = useState(initialRecords);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<{ kind: "close" | "cancel"; record: Maintenance } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  // Only AVAILABLE, non-retired vehicles can enter the shop.
  const shopEligible = vehicles.filter((v) => v.status === "AVAILABLE");

  function upsert(m: Maintenance) {
    setRecords((prev) => {
      const i = prev.findIndex((x) => x.id === m.id);
      if (i === -1) return [m, ...prev];
      const next = [...prev];
      next[i] = m;
      return next;
    });
  }

  async function submit() {
    setSaving(true);
    setErrors({});
    try {
      const res = await fetch("/api/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, cost: form.cost || 0, start_date: form.start_date || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors)
          setErrors(Object.fromEntries(Object.entries(data.fieldErrors).map(([k, v]) => [k, (v as string[])[0]])));
        else toast.error(data.error ?? "Could not log service");
        return;
      }
      upsert(data.maintenance);
      toast.success(`Service logged for ${data.maintenance.vehicle_name}`);
      setForm(EMPTY);
      // Reflect the vehicle now being IN_SHOP in the local dropdown list.
      const vi = vehicles.findIndex((v) => v.id === data.maintenance.vehicle_id);
      if (vi !== -1) vehicles[vi] = { ...vehicles[vi], status: "IN_SHOP" };
    } catch {
      toast.error("Network error");
    } finally {
      setSaving(false);
    }
  }

  async function act(record: Maintenance, kind: "close" | "cancel") {
    setBusyId(record.id);
    try {
      const res = await fetch(`/api/maintenance/${record.id}/${kind}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Action failed");
        return;
      }
      upsert(data.maintenance);
      toast.success(kind === "close" ? "Maintenance closed — vehicle returned to service" : "Maintenance cancelled");
    } finally {
      setBusyId(null);
    }
  }

  const columns: Column<Maintenance>[] = [
    { key: "vehicle", header: "Vehicle", render: (m) => <span className="font-medium">{m.vehicle_name}</span>, sortValue: (m) => m.vehicle_name ?? "" },
    { key: "service", header: "Service", render: (m) => (
      <div>
        <div>{m.service_type}</div>
        {m.description && <div className="text-xs text-muted-foreground line-clamp-1">{m.description}</div>}
      </div>
    ), sortValue: (m) => m.service_type },
    { key: "cost", header: "Cost", numeric: true, render: (m) => formatCurrency(m.cost), sortValue: (m) => m.cost },
    { key: "start", header: "Start", render: (m) => formatDate(m.start_date), sortValue: (m) => m.start_date },
    { key: "end", header: "End", render: (m) => formatDate(m.end_date), sortValue: (m) => m.end_date ?? "" },
    { key: "by", header: "Performed by", render: (m) => m.performed_by ?? "—" },
    { key: "status", header: "Status", render: (m) => <StatusBadge status={m.status} />, sortValue: (m) => m.status },
  ];

  if (canWrite) {
    columns.push({
      key: "actions",
      header: "",
      render: (m) => {
        const open = m.status === "SCHEDULED" || m.status === "IN_PROGRESS";
        if (!open) return null;
        return (
          <div onClick={(e) => e.stopPropagation()}>
            <DropdownMenu>
              <DropdownMenuTrigger className="grid place-items-center size-8 rounded-md hover:bg-muted" aria-label="Actions">
                <MoreHorizontal className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setConfirm({ kind: "close", record: m })}>
                  <CheckCircle2 className="size-4" /> Close (return to service)
                </DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onClick={() => setConfirm({ kind: "cancel", record: m })}>
                  <XCircle className="size-4" /> Cancel
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    });
  }

  const openCount = records.filter((m) => m.status === "SCHEDULED" || m.status === "IN_PROGRESS").length;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Maintenance</h1>
          <p className="page-subtitle">{records.length} records · {openCount} open</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
        {/* LEFT — log form */}
        {canWrite ? (
          <section className="surface">
            <div className="surface-header">Log service record</div>
            <div className="p-4 space-y-3">
              <Field label="Vehicle" htmlFor="mveh" hint="Only AVAILABLE vehicles can be sent to the shop.">
                <SelectField
                  id="mveh"
                  value={form.vehicle_id}
                  onChange={(v) => set("vehicle_id", v)}
                  options={[
                    { value: "", label: shopEligible.length ? "Select a vehicle…" : "No available vehicles" },
                    ...shopEligible.map((v) => ({ value: v.id, label: `${v.name} · ${v.status}` })),
                  ]}
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Service type" htmlFor="mtype" error={errors.service_type}>
                  <Input id="mtype" value={form.service_type} onChange={(e) => set("service_type", e.target.value)} placeholder="Oil Change" aria-invalid={!!errors.service_type} />
                </Field>
                <Field label="Cost (₹)" htmlFor="mcost" error={errors.cost}>
                  <Input id="mcost" type="number" min="0" step="0.01" value={form.cost} onChange={(e) => set("cost", e.target.value)} placeholder="2500" />
                </Field>
                <Field label="Start date" htmlFor="mstart">
                  <Input id="mstart" type="date" value={form.start_date} onChange={(e) => set("start_date", e.target.value)} />
                </Field>
                <Field label="Status" htmlFor="mstatus">
                  <SelectField
                    id="mstatus"
                    value={form.status}
                    onChange={(v) => set("status", v)}
                    options={[
                      { value: "IN_PROGRESS", label: "In Progress" },
                      { value: "SCHEDULED", label: "Scheduled" },
                    ]}
                  />
                </Field>
                <Field label="Performed by" htmlFor="mby" className="col-span-2">
                  <Input id="mby" value={form.performed_by} onChange={(e) => set("performed_by", e.target.value)} placeholder="AutoCare Garage" />
                </Field>
                <Field label="Description" htmlFor="mdesc" className="col-span-2">
                  <Textarea id="mdesc" rows={2} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Optional" />
                </Field>
              </div>

              <Button className="w-full" onClick={submit} disabled={saving || !form.vehicle_id || !form.service_type}>
                <Wrench className="size-4" /> Log service record
              </Button>

              {/* Transition legend from the wireframe */}
              <div className="rounded-md border border-border bg-muted/40 p-3 space-y-2">
                <div className="transition-arrow">
                  <StatusBadge status="AVAILABLE" /> <ArrowRight className="size-4 text-muted-foreground" /> <StatusBadge status="IN_SHOP" />
                  <span className="text-xs text-muted-foreground ml-1">on open</span>
                </div>
                <div className="transition-arrow">
                  <StatusBadge status="IN_SHOP" /> <ArrowRight className="size-4 text-muted-foreground" /> <StatusBadge status="AVAILABLE" />
                  <span className="text-xs text-muted-foreground ml-1">on close</span>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="surface p-6 text-sm text-muted-foreground">
            View-only access. Logging maintenance is limited to Fleet Managers and Admins.
          </section>
        )}

        {/* RIGHT — service log */}
        <section>
          <DataTable
            columns={columns}
            rows={records}
            rowKey={(m) => m.id}
            searchText={(m) => `${m.vehicle_name ?? ""} ${m.service_type} ${m.performed_by ?? ""}`}
            emptyTitle="No maintenance records"
            emptyHint="Log a service record to send a vehicle to the shop."
          />
        </section>
      </div>

      <ConfirmDialog
        open={confirm?.kind === "close"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Close maintenance for ${confirm?.record.vehicle_name}?`}
        description="Marks the record COMPLETED and returns the vehicle to AVAILABLE — unless it has been retired, in which case it stays retired."
        confirmLabel="Close & return to service"
        onConfirm={() => { if (confirm) act(confirm.record, "close"); setConfirm(null); }}
      />
      <ConfirmDialog
        open={confirm?.kind === "cancel"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Cancel maintenance for ${confirm?.record.vehicle_name}?`}
        description="Marks the record CANCELLED. If it was holding the vehicle in the shop, the vehicle returns to AVAILABLE."
        confirmLabel="Cancel record"
        destructive
        onConfirm={() => { if (confirm) act(confirm.record, "cancel"); setConfirm(null); }}
      />
    </>
  );
}
