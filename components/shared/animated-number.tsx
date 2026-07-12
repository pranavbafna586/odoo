"use client";

import { useEffect, useRef, useState } from "react";
import { useMotionValue, animate, useInView } from "framer-motion";
import { COUNT_UP_MS } from "@/lib/motion";

interface Props {
  value: number;
  /** Decimal places to render. */
  decimals?: number;
  prefix?: string;
  suffix?: string;
  /** Locale grouping (en-IN). */
  format?: boolean;
}

/**
 * KPI count-up (§14 #2). Animates 0 → value ONCE on mount (when it scrolls into
 * view), ~700ms. Never re-animates on re-render. Uses a motion value + rAF loop.
 */
export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  format = true,
}: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const mv = useMotionValue(0);
  const [display, setDisplay] = useState("0");
  const started = useRef(false);

  useEffect(() => {
    if (!inView || started.current) return;
    started.current = true;
    const controls = animate(mv, value, {
      duration: COUNT_UP_MS / 1000,
      ease: "easeOut",
      onUpdate: (v) => setDisplay(fmt(v, decimals, format)),
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, value]);

  return (
    <span ref={ref} className="tabular">
      {prefix}
      {display}
      {suffix}
    </span>
  );
}

function fmt(v: number, decimals: number, group: boolean): string {
  if (!group) return v.toFixed(decimals);
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(v);
}
