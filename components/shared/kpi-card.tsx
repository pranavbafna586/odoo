import type { LucideIcon } from "lucide-react";
import { AnimatedNumber } from "./animated-number";

interface Props {
  label: string;
  value: number;
  icon?: LucideIcon;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  hint?: string;
  /** CSS color for the top accent bar (a status token or --brand). */
  accent?: string;
}

/** Dashboard/analytics KPI tile with a count-up value (§14 #2). */
export function KpiCard({
  label,
  value,
  icon: Icon,
  decimals = 0,
  prefix,
  suffix,
  hint,
  accent,
}: Props) {
  return (
    <div
      className="kpi-card"
      style={accent ? ({ "--_accent": accent } as React.CSSProperties) : undefined}
    >
      <div className="kpi-label">
        {Icon && <Icon className="size-3.5" />}
        {label}
      </div>
      <div className="kpi-value">
        <AnimatedNumber
          value={value}
          decimals={decimals}
          prefix={prefix}
          suffix={suffix}
        />
      </div>
      {hint && <div className="kpi-hint">{hint}</div>}
    </div>
  );
}
