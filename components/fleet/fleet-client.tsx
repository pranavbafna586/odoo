"use client";

import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/shared/form-field";
import { DataTable, type Column } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { VehicleFormDialog } from "./vehicle-form-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Plus, Search, MoreHorizontal, Pencil, Archive, Trash2 } from "lucide-react";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { VEHICLE_TYPES } from "@/types/domain";
import type { Vehicle } from "@/types/db";
import { toast } from "sonner";

const STATUS_OPTIONS = [
  { value: "ALL", label: "All statuses" },
  { value: "AVAILABLE", label: "Available" },
  { value: "ON_TRIP", label: "On Trip" },
  { value: "IN_SHOP", label: "In Shop" },
  { value: "RETIRED", label: "Retired" },
];

export function FleetClient({
  initialVehicles,
  canWrite,
}: {
  initialVehicles: Vehicle[];
  canWrite: boolean;
}) {
  const [vehicles, setVehicles] = useState(initialVehicles);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [confirm, setConfirm] = useState<{ kind: "retire" | "delete"; vehicle: Vehicle } | null>(null);

  const filtered = useMemo(
    () =>
      vehicles.filter(
        (v) =>
          (typeFilter === "ALL" || v.type === typeFilter) &&
          (statusFilter === "ALL" || v.status === statusFilter),
      ),
    [vehicles, typeFilter, statusFilter],
  );

  function upsert(v: Vehicle) {
    setVehicles((prev) => {
      const i = prev.findIndex((x) => x.id === v.id);
      if (i === -1) return [...prev, v].sort((a, b) => a.name.localeCompare(b.name));
      const next = [...prev];
      next[i] = v;
      return next;
    });
  }

  async function doRetire(v: Vehicle) {
    const res = await fetch(`/api/vehicles/${v.id}/retire`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Could not retire vehicle");
      return;
    }
    upsert(data.vehicle);
    toast.success(`${v.name} retired`);
  }

  async function doDelete(v: Vehicle) {
    const res = await fetch(`/api/vehicles/${v.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      // 23503 → the "retire instead" message. This is the R-history lesson (§11).
      toast.error(data.error ?? "Could not delete vehicle");
      return;
    }
    setVehicles((prev) => prev.filter((x) => x.id !== v.id));
    toast.success(`${v.name} deleted`);
  }

  const columns: Column<Vehicle>[] = [
    {
      key: "registration_number",
      header: "Reg No.",
      render: (v) => <span className="tabular font-medium">{v.registration_number}</span>,
      sortValue: (v) => v.registration_number,
    },
    {
      key: "name",
      header: "Name / Model",
      render: (v) => (
        <div>
          <div className="font-medium">{v.name}</div>
          {v.model && <div className="text-xs text-muted-foreground">{v.model}</div>}
        </div>
      ),
      sortValue: (v) => v.name,
    },
    { key: "type", header: "Type", render: (v) => v.type, sortValue: (v) => v.type },
    {
      key: "cap",
      header: "Capacity",
      numeric: true,
      render: (v) => `${formatNumber(v.max_load_capacity)} kg`,
      sortValue: (v) => v.max_load_capacity,
    },
    {
      key: "odo",
      header: "Odometer",
      numeric: true,
      render: (v) => `${formatNumber(v.odometer)} km`,
      sortValue: (v) => v.odometer,
    },
    {
      key: "acq",
      header: "Acq. Cost",
      numeric: true,
      render: (v) => formatCurrency(v.acquisition_cost),
      sortValue: (v) => v.acquisition_cost,
    },
    {
      key: "status",
      header: "Status",
      render: (v) => <StatusBadge status={v.status} />,
      sortValue: (v) => v.status,
    },
  ];

  if (canWrite) {
    columns.push({
      key: "actions",
      header: "",
      render: (v) => (
        <div onClick={(e) => e.stopPropagation()}>
          <DropdownMenu>
            <DropdownMenuTrigger className="grid place-items-center size-8 rounded-md hover:bg-muted" aria-label="Actions">
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => { setEditing(v); setFormOpen(true); }}>
                <Pencil className="size-4" /> Edit
              </DropdownMenuItem>
              {v.status !== "RETIRED" && (
                <DropdownMenuItem onClick={() => setConfirm({ kind: "retire", vehicle: v })}>
                  <Archive className="size-4" /> Retire
                </DropdownMenuItem>
              )}
              <DropdownMenuItem variant="destructive" onClick={() => setConfirm({ kind: "delete", vehicle: v })}>
                <Trash2 className="size-4" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    });
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Vehicle Registry</h1>
          <p className="page-subtitle">{vehicles.length} vehicles in the fleet</p>
        </div>
        {canWrite && (
          <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus /> Add Vehicle
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-3">
        <div className="relative flex-1 min-w-52 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input className="pl-8" placeholder="Search name or reg no…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="w-40">
          <SelectField value={typeFilter} onChange={setTypeFilter} options={[{ value: "ALL", label: "All types" }, ...VEHICLE_TYPES.map((t) => ({ value: t, label: t }))]} />
        </div>
        <div className="w-44">
          <SelectField value={statusFilter} onChange={setStatusFilter} options={STATUS_OPTIONS} />
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        rowKey={(v) => v.id}
        search={search}
        searchText={(v) => `${v.name} ${v.registration_number} ${v.model ?? ""}`}
        emptyTitle="No vehicles match your filters"
        emptyHint="Adjust the filters or add a new vehicle to the fleet."
      />

      <p className="text-xs text-muted-foreground mt-3">
        Rule: Registration No. must be unique · Retired / In Shop vehicles are hidden from the Trip Dispatcher.
      </p>

      {canWrite && (
        <VehicleFormDialog open={formOpen} onOpenChange={setFormOpen} vehicle={editing} onSaved={upsert} />
      )}

      <ConfirmDialog
        open={confirm?.kind === "retire"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Retire ${confirm?.vehicle.name}?`}
        description="Retired vehicles are removed from dispatch but their history is kept. This is the recommended way to take a vehicle out of service."
        confirmLabel="Retire vehicle"
        onConfirm={() => { if (confirm) doRetire(confirm.vehicle); setConfirm(null); }}
      />
      <ConfirmDialog
        open={confirm?.kind === "delete"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Delete ${confirm?.vehicle.name}?`}
        description="Permanently deletes the vehicle. If it has any trips, deletion is blocked — retire it instead to preserve history."
        confirmLabel="Delete"
        destructive
        onConfirm={() => { if (confirm) doDelete(confirm.vehicle); setConfirm(null); }}
      />
    </>
  );
}
