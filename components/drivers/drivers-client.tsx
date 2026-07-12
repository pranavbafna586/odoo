"use client";

import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/shared/form-field";
import { DataTable, type Column } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DriverFormDialog } from "./driver-form-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Plus, Search, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { formatDate } from "@/lib/utils";
import type { Driver } from "@/types/db";
import { toast } from "sonner";

const STATUS_OPTIONS = [
  { value: "ALL", label: "All statuses" },
  { value: "AVAILABLE", label: "Available" },
  { value: "ON_TRIP", label: "On Trip" },
  { value: "OFF_DUTY", label: "Off Duty" },
  { value: "SUSPENDED", label: "Suspended" },
];

function scoreColor(score: number): string {
  if (score >= 85) return "var(--status-available)";
  if (score >= 60) return "var(--status-in-shop)";
  return "var(--status-retired)";
}

export function DriversClient({
  initialDrivers,
  canWrite,
}: {
  initialDrivers: Driver[];
  canWrite: boolean;
}) {
  const [drivers, setDrivers] = useState(initialDrivers);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Driver | null>(null);
  const [toDelete, setToDelete] = useState<Driver | null>(null);

  const filtered = useMemo(
    () => drivers.filter((d) => statusFilter === "ALL" || d.status === statusFilter),
    [drivers, statusFilter],
  );

  function upsert(d: Driver) {
    setDrivers((prev) => {
      const i = prev.findIndex((x) => x.id === d.id);
      if (i === -1) return [...prev, d].sort((a, b) => a.full_name.localeCompare(b.full_name));
      const next = [...prev];
      next[i] = d;
      return next;
    });
  }

  async function doDelete(d: Driver) {
    const res = await fetch(`/api/drivers/${d.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Could not delete driver");
      return;
    }
    setDrivers((prev) => prev.filter((x) => x.id !== d.id));
    toast.success(`${d.full_name} deleted`);
  }

  const columns: Column<Driver>[] = [
    {
      key: "name",
      header: "Driver",
      render: (d) => <span className="font-medium">{d.full_name}</span>,
      sortValue: (d) => d.full_name,
    },
    {
      key: "license",
      header: "License No.",
      render: (d) => <span className="tabular">{d.license_number}</span>,
      sortValue: (d) => d.license_number,
    },
    { key: "cat", header: "Category", render: (d) => d.license_category, sortValue: (d) => d.license_category },
    {
      key: "expiry",
      header: "Expiry",
      // §7.4 — expired licenses render in red with an EXPIRED tag.
      render: (d) => (
        <span className={d.is_license_expired ? "expiry-expired tabular" : "tabular"}>
          {formatDate(d.license_expiry_date)}
          {d.is_license_expired && <span className="tag-expired">EXPIRED</span>}
        </span>
      ),
      sortValue: (d) => d.license_expiry_date,
    },
    { key: "contact", header: "Contact", render: (d) => d.contact_number ?? "—" },
    {
      key: "trips",
      header: "Trips",
      numeric: true,
      render: (d) => d.trips_completed,
      sortValue: (d) => d.trips_completed,
    },
    {
      key: "score",
      header: "Safety",
      render: (d) => (
        <span className="score-meter">
          <span className="score-track">
            <span className="score-fill" style={{ width: `${d.safety_score}%`, background: scoreColor(d.safety_score) }} />
          </span>
          <span className="tabular text-xs">{d.safety_score}</span>
        </span>
      ),
      sortValue: (d) => d.safety_score,
    },
    {
      key: "status",
      header: "Status",
      render: (d) => <StatusBadge status={d.status} />,
      sortValue: (d) => d.status,
    },
  ];

  if (canWrite) {
    columns.push({
      key: "actions",
      header: "",
      render: (d) => (
        <div onClick={(e) => e.stopPropagation()}>
          <DropdownMenu>
            <DropdownMenuTrigger className="grid place-items-center size-8 rounded-md hover:bg-muted" aria-label="Actions">
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => { setEditing(d); setFormOpen(true); }}>
                <Pencil className="size-4" /> Edit
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onClick={() => setToDelete(d)}>
                <Trash2 className="size-4" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    });
  }

  const expiredCount = drivers.filter((d) => d.is_license_expired).length;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Drivers & Safety</h1>
          <p className="page-subtitle">
            {drivers.length} drivers
            {expiredCount > 0 && (
              <span className="expiry-expired"> · {expiredCount} with expired license</span>
            )}
          </p>
        </div>
        {canWrite && (
          <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus /> Add Driver
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-3">
        <div className="relative flex-1 min-w-52 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input className="pl-8" placeholder="Search name or license…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="w-44">
          <SelectField value={statusFilter} onChange={setStatusFilter} options={STATUS_OPTIONS} />
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        rowKey={(d) => d.id}
        search={search}
        searchText={(d) => `${d.full_name} ${d.license_number}`}
        emptyTitle="No drivers match your filters"
      />

      <p className="text-xs text-muted-foreground mt-3">
        Rule: Expired license or Suspended status → blocked from trip assignment.
      </p>

      {canWrite && (
        <DriverFormDialog open={formOpen} onOpenChange={setFormOpen} driver={editing} onSaved={upsert} />
      )}
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete ${toDelete?.full_name}?`}
        description="Permanently deletes the driver. If they have any trips, deletion is blocked to preserve history."
        confirmLabel="Delete"
        destructive
        onConfirm={() => { if (toDelete) doDelete(toDelete); setToDelete(null); }}
      />
    </>
  );
}
