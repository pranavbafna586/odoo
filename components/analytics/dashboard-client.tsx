"use client";

import { useState, useMemo } from "react";
import { KpiCard } from "@/components/shared/kpi-card";
import { DataTable, type Column } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { SelectField } from "@/components/shared/form-field";
import { STATUS_LABELS, VEHICLE_TYPES } from "@/types/domain";
import type { DashboardKpis, VehicleStatus } from "@/types/domain";
import type { Trip, Vehicle } from "@/types/db";
import { formatCurrency, formatNumber } from "@/lib/utils";
import {
  Truck, CheckCircle2, Wrench, Route, Clock, Users, Gauge, MapPin,
} from "lucide-react";

interface Props {
  name: string;
  kpis: DashboardKpis;
  breakdown: { status: VehicleStatus; count: number }[];
  recentTrips: Trip[];
  vehicles: Vehicle[];
  regions: string[];
}

const STATUS_COLOR: Record<string, string> = {
  AVAILABLE: "var(--status-available)",
  ON_TRIP: "var(--status-on-trip)",
  IN_SHOP: "var(--status-in-shop)",
  RETIRED: "var(--status-retired)",
};

export function DashboardClient({ name, kpis, breakdown, recentTrips, vehicles, regions }: Props) {
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [regionFilter, setRegionFilter] = useState("ALL");

  // Filters apply to the vehicle status breakdown (the fleet-facing view).
  const filteredVehicles = useMemo(
    () =>
      vehicles.filter(
        (v) =>
          (typeFilter === "ALL" || v.type === typeFilter) &&
          (statusFilter === "ALL" || v.status === statusFilter) &&
          (regionFilter === "ALL" || v.region === regionFilter),
      ),
    [vehicles, typeFilter, statusFilter, regionFilter],
  );

  const filteredBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const v of filteredVehicles) counts[v.status] = (counts[v.status] ?? 0) + 1;
    return (Object.keys(STATUS_COLOR) as VehicleStatus[])
      .map((status) => ({ status, count: counts[status] ?? 0 }))
      .filter((b) => b.count > 0);
  }, [filteredVehicles]);
  void breakdown; // unfiltered breakdown available; we render the filtered one.

  const maxCount = Math.max(1, ...filteredBreakdown.map((b) => b.count));
  const totalFiltered = filteredVehicles.length;

  const tripColumns: Column<Trip>[] = [
    { key: "code", header: "Trip", render: (t) => <span className="tabular font-medium">{t.trip_code}</span> },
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
    { key: "revenue", header: "Revenue", numeric: true, render: (t) => formatCurrency(t.revenue) },
    { key: "status", header: "Status", render: (t) => <StatusBadge status={t.status} /> },
  ];

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Welcome back, {name.split(" ")[0]} — here&apos;s your fleet at a glance.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-32">
            <SelectField value={typeFilter} onChange={setTypeFilter} options={[{ value: "ALL", label: "All types" }, ...VEHICLE_TYPES.map((t) => ({ value: t, label: t }))]} />
          </div>
          <div className="w-36">
            <SelectField value={statusFilter} onChange={setStatusFilter} options={[{ value: "ALL", label: "All statuses" }, ...(["AVAILABLE", "ON_TRIP", "IN_SHOP", "RETIRED"] as const).map((s) => ({ value: s, label: STATUS_LABELS[s] }))]} />
          </div>
          {regions.length > 0 && (
            <div className="w-32">
              <SelectField value={regionFilter} onChange={setRegionFilter} options={[{ value: "ALL", label: "All regions" }, ...regions.map((r) => ({ value: r, label: r }))]} />
            </div>
          )}
        </div>
      </div>

      {/* 7 KPI cards */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
        <KpiCard label="Active Vehicles" value={kpis.activeVehicles} icon={Truck} accent="var(--status-on-trip)" />
        <KpiCard label="Available" value={kpis.availableVehicles} icon={CheckCircle2} accent="var(--status-available)" />
        <KpiCard label="In Maintenance" value={kpis.inMaintenance} icon={Wrench} accent="var(--status-in-shop)" />
        <KpiCard label="Active Trips" value={kpis.activeTrips} icon={Route} accent="var(--status-on-trip)" />
        <KpiCard label="Pending Trips" value={kpis.pendingTrips} icon={Clock} accent="var(--status-draft)" />
        <KpiCard label="Drivers On Duty" value={kpis.driversOnDuty} icon={Users} accent="var(--status-available)" />
        <KpiCard label="Fleet Utilization" value={kpis.fleetUtilization} icon={Gauge} suffix="%" decimals={1} accent="var(--brand)" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr] mt-4">
        {/* Recent trips */}
        <section>
          <div className="surface-header rounded-t-lg border border-b-0 border-border">Recent Trips</div>
          <DataTable
            columns={tripColumns}
            rows={recentTrips}
            rowKey={(t) => t.id}
            emptyTitle="No trips yet"
          />
        </section>

        {/* Vehicle status breakdown */}
        <section className="surface">
          <div className="surface-header">
            <span>Vehicle Status</span>
            <span className="text-xs text-muted-foreground">{totalFiltered} vehicles</span>
          </div>
          <div className="p-4 space-y-3">
            {filteredBreakdown.length === 0 ? (
              <div className="empty-state py-8"><span className="text-sm">No vehicles match your filters.</span></div>
            ) : (
              filteredBreakdown.map((b) => (
                <div key={b.status} className="hbar-row">
                  <span className="flex items-center"><StatusBadge status={b.status} /></span>
                  <span className="hbar-track">
                    <span
                      className="hbar-fill"
                      style={{ width: `${(b.count / maxCount) * 100}%`, ["--_c" as string]: STATUS_COLOR[b.status] }}
                    />
                  </span>
                  <span className="tabular text-right font-medium">{formatNumber(b.count)}</span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </>
  );
}
