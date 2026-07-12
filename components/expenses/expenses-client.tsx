"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FuelFormDialog } from "./fuel-form-dialog";
import { ExpenseFormDialog } from "./expense-form-dialog";
import { formatCurrency, formatDate, formatNumber } from "@/lib/utils";
import type { FuelLog, Expense } from "@/types/db";
import { Fuel, Plus, Receipt } from "lucide-react";

interface Opt { id: string; name?: string; code?: string }
interface Props {
  initialFuel: FuelLog[];
  initialExpenses: Expense[];
  totals: { fuel: number; maintenance: number; expenses: number };
  vehicles: Opt[];
  drivers: Opt[];
  trips: Opt[];
  canWrite: boolean;
}

const EXPENSE_TYPE_COLORS: Record<string, string> = {
  TOLL: "var(--status-on-trip)",
  PARKING: "var(--status-off-duty)",
  FINE: "var(--status-retired)",
  MISC: "var(--status-draft)",
};

export function ExpensesClient({ initialFuel, initialExpenses, totals, vehicles, drivers, trips, canWrite }: Props) {
  const [fuel, setFuel] = useState(initialFuel);
  const [expenses, setExpenses] = useState(initialExpenses);
  const [tab, setTab] = useState<"fuel" | "expenses">("fuel");
  const [fuelOpen, setFuelOpen] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [fuelTotal, setFuelTotal] = useState(totals.fuel);
  const [expTotal, setExpTotal] = useState(totals.expenses);

  function addFuel(f: FuelLog) {
    setFuel((p) => [f, ...p]);
    setFuelTotal((t) => t + f.cost);
  }
  function addExpense(e: Expense) {
    setExpenses((p) => [e, ...p]);
    setExpTotal((t) => t + e.amount);
  }

  // §7.7: TOTAL OPERATIONAL COST (AUTO) = FUEL + MAINTENANCE (+ other expenses).
  const operationalCost = fuelTotal + totals.maintenance + expTotal;

  const fuelColumns: Column<FuelLog>[] = [
    { key: "date", header: "Date", render: (f) => formatDate(f.logged_at), sortValue: (f) => f.logged_at },
    { key: "vehicle", header: "Vehicle", render: (f) => <span className="font-medium">{f.vehicle_name}</span>, sortValue: (f) => f.vehicle_name ?? "" },
    { key: "driver", header: "Driver", render: (f) => f.driver_name ?? "—" },
    { key: "trip", header: "Trip", render: (f) => f.trip_code ? <span className="tabular">{f.trip_code}</span> : "—" },
    { key: "liters", header: "Litres", numeric: true, render: (f) => formatNumber(f.liters, 2), sortValue: (f) => f.liters },
    { key: "cost", header: "Cost", numeric: true, render: (f) => formatCurrency(f.cost), sortValue: (f) => f.cost },
    { key: "odo", header: "Odometer", numeric: true, render: (f) => f.odometer_reading != null ? `${formatNumber(f.odometer_reading)} km` : "—", sortValue: (f) => f.odometer_reading ?? 0 },
  ];

  const expenseColumns: Column<Expense>[] = [
    { key: "date", header: "Date", render: (e) => formatDate(e.incurred_at), sortValue: (e) => e.incurred_at },
    {
      key: "type",
      header: "Type",
      render: (e) => (
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ background: EXPENSE_TYPE_COLORS[e.type] }} />
          {e.type}
        </span>
      ),
      sortValue: (e) => e.type,
    },
    { key: "vehicle", header: "Vehicle", render: (e) => e.vehicle_name ?? "—" },
    { key: "trip", header: "Trip", render: (e) => e.trip_code ?? "—" },
    { key: "desc", header: "Description", render: (e) => e.description ?? "—" },
    { key: "amount", header: "Amount", numeric: true, render: (e) => formatCurrency(e.amount), sortValue: (e) => e.amount },
  ];

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Fuel &amp; Expenses</h1>
          <p className="page-subtitle">{fuel.length} fuel logs · {expenses.length} other expenses</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="seg-tabs">
            <button className="seg-tab" data-active={tab === "fuel"} onClick={() => setTab("fuel")}>Fuel</button>
            <button className="seg-tab" data-active={tab === "expenses"} onClick={() => setTab("expenses")}>Expenses</button>
          </div>
          {canWrite && tab === "fuel" && (
            <Button onClick={() => setFuelOpen(true)}><Fuel className="size-4" /> Log Fuel</Button>
          )}
          {canWrite && tab === "expenses" && (
            <Button onClick={() => setExpenseOpen(true)}><Plus className="size-4" /> Add Expense</Button>
          )}
        </div>
      </div>

      {tab === "fuel" ? (
        <DataTable
          columns={fuelColumns}
          rows={fuel}
          rowKey={(f) => f.id}
          searchText={(f) => `${f.vehicle_name ?? ""} ${f.driver_name ?? ""} ${f.trip_code ?? ""}`}
          emptyTitle="No fuel logs yet"
          emptyHint="Log a fuel purchase to start tracking efficiency and cost."
          emptyAction={canWrite ? <Button size="sm" onClick={() => setFuelOpen(true)}><Fuel className="size-4" /> Log Fuel</Button> : undefined}
        />
      ) : (
        <DataTable
          columns={expenseColumns}
          rows={expenses}
          rowKey={(e) => e.id}
          searchText={(e) => `${e.type} ${e.vehicle_name ?? ""} ${e.description ?? ""}`}
          emptyTitle="No expenses yet"
          emptyHint="Record tolls, parking, fines and other operational costs."
          emptyAction={canWrite ? <Button size="sm" onClick={() => setExpenseOpen(true)}><Receipt className="size-4" /> Add Expense</Button> : undefined}
        />
      )}

      {/* THE bold auto-total footer (§7.7) */}
      <div className="cost-footer">
        <div className="cost-formula">
          <span className="cost-chip"><span className="val tabular">{formatCurrency(fuelTotal)}</span>Fuel</span>
          <span className="text-lg">+</span>
          <span className="cost-chip"><span className="val tabular">{formatCurrency(totals.maintenance)}</span>Maintenance</span>
          <span className="text-lg">+</span>
          <span className="cost-chip"><span className="val tabular">{formatCurrency(expTotal)}</span>Expenses</span>
        </div>
        <div className="cost-chip cost-total text-right">
          <span className="val tabular">{formatCurrency(operationalCost)}</span>
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Total Operational Cost (auto)</span>
        </div>
      </div>

      {canWrite && (
        <>
          <FuelFormDialog open={fuelOpen} onOpenChange={setFuelOpen} vehicles={vehicles} drivers={drivers} trips={trips} onSaved={addFuel} />
          <ExpenseFormDialog open={expenseOpen} onOpenChange={setExpenseOpen} vehicles={vehicles} trips={trips} onSaved={addExpense} />
        </>
      )}
    </>
  );
}
