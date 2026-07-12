"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";
import { KpiCard } from "@/components/shared/kpi-card";
import { ExportButton } from "@/components/shared/export-button";
import { formatCurrency } from "@/lib/utils";
import type { AnalyticsKpis } from "@/types/domain";
import { Fuel, Gauge, Wallet, TrendingUp } from "lucide-react";

interface Props {
  kpis: AnalyticsKpis;
  monthlyRevenue: { month: string; revenue: number }[];
  topCostliest: { name: string; cost: number }[];
}

// Compact ₹ for axis ticks: 45024 → ₹45k, 209755 → ₹2.1L (Indian lakh).
function compactInr(n: number): string {
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(1)}Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(1)}L`;
  if (n >= 1e3) return `₹${(n / 1e3).toFixed(0)}k`;
  return `₹${n}`;
}

function ChartTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-sm shadow-md">
      <div className="font-medium">{label}</div>
      <div className="tabular text-muted-foreground">{formatCurrency(payload[0].value)}</div>
    </div>
  );
}

export function AnalyticsClient({ kpis, monthlyRevenue, topCostliest }: Props) {
  const maxCost = Math.max(1, ...topCostliest.map((v) => v.cost));

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports &amp; Analytics</h1>
          <p className="page-subtitle">Fleet performance and operational cost. Retired vehicles are excluded from utilization.</p>
        </div>
      </div>

      {/* 4 KPI cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <KpiCard
            label="Fuel Efficiency"
            value={kpis.fuelEfficiency ?? 0}
            icon={Fuel}
            suffix={kpis.fuelEfficiency != null ? " km/l" : ""}
            decimals={2}
            accent="var(--status-on-trip)"
            hint={kpis.fuelEfficiency == null ? "No fuel data yet" : undefined}
          />
        </div>
        <KpiCard label="Fleet Utilization" value={kpis.fleetUtilization} icon={Gauge} suffix="%" decimals={1} accent="var(--brand)" />
        <KpiCard label="Operational Cost" value={kpis.operationalCost} icon={Wallet} prefix="₹" accent="var(--status-in-shop)" />
        <KpiCard label="Vehicle ROI" value={kpis.vehicleRoi ?? 0} icon={TrendingUp} suffix="%" decimals={1} accent="var(--status-available)" hint={kpis.vehicleRoi == null ? "No acquisition cost" : undefined} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr] mt-4">
        {/* Monthly revenue bar chart */}
        <section className="surface">
          <div className="surface-header">
            <span>Monthly Revenue</span>
            <ExportButton report="monthly-revenue" label="CSV" />
          </div>
          <div className="p-4 pt-6">
            {monthlyRevenue.length === 0 ? (
              <div className="empty-state py-10"><span className="text-sm">No completed trips yet.</span></div>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={monthlyRevenue} margin={{ top: 4, right: 8, left: 4, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis tickFormatter={compactInr} tickLine={false} axisLine={false} width={52} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: "color-mix(in oklch, var(--muted-foreground) 10%, transparent)" }} />
                  <Bar dataKey="revenue" fill="var(--status-on-trip)" radius={[6, 6, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Top costliest vehicles — horizontal bars */}
        <section className="surface">
          <div className="surface-header">
            <span>Top Costliest Vehicles</span>
            <ExportButton report="top-costliest" label="CSV" />
          </div>
          <div className="p-4 space-y-3">
            {topCostliest.length === 0 ? (
              <div className="empty-state py-8"><span className="text-sm">No cost data.</span></div>
            ) : (
              topCostliest.map((v, i) => (
                <div key={v.name} className="hbar-row" style={{ gridTemplateColumns: "6rem 1fr 5rem" }}>
                  <span className="font-medium">{v.name}</span>
                  <span className="hbar-track">
                    <span
                      className="hbar-fill"
                      style={{
                        width: `${(v.cost / maxCost) * 100}%`,
                        ["--_c" as string]: i === 0 ? "var(--status-retired)" : "var(--status-in-shop)",
                      }}
                    />
                  </span>
                  <span className="tabular text-right text-sm font-medium">{compactInr(v.cost)}</span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Report exports */}
      <section className="surface mt-4">
        <div className="surface-header">Export reports</div>
        <div className="p-4 flex flex-wrap gap-2">
          <ExportButton report="trips" label="Trips" />
          <ExportButton report="fuel" label="Fuel logs" />
          <ExportButton report="expenses" label="Expenses" />
          <ExportButton report="vehicles" label="Fleet" />
        </div>
      </section>

      <p className="text-xs text-muted-foreground mt-3 tabular">
        Fuel Efficiency = Σ distance / Σ litres · Utilization = on-trip / non-retired vehicles · ROI = (revenue − fuel − maintenance) / acquisition cost.
      </p>
    </>
  );
}
