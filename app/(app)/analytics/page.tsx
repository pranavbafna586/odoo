import { requireApiAccess } from "@/lib/api";
import {
  getAnalyticsKpis,
  getMonthlyRevenue,
  getTopCostliestVehicles,
} from "@/lib/repositories/analytics.repo";
import { AnalyticsClient } from "@/components/analytics/analytics-client";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  await requireApiAccess("analytics", "read");
  const [kpis, monthlyRevenue, topCostliest] = await Promise.all([
    getAnalyticsKpis(),
    getMonthlyRevenue(),
    getTopCostliestVehicles(5),
  ]);

  return (
    <AnalyticsClient kpis={kpis} monthlyRevenue={monthlyRevenue} topCostliest={topCostliest} />
  );
}
