"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import { violationMotion, violationTransition } from "@/lib/motion";

interface CapacityInfo {
  capacity: number;
  cargoWeight: number;
  exceeded: boolean;
  over: number;
}

/**
 * The red dashed rule-violation box from the wireframe (§5) — the single most
 * demo-critical UI element. Slides down + fades in when violations appear (§14 #3),
 * out when they clear. When a capacity check is in play it renders the exact
 * 3-line format the spec mandates, with specific numbers.
 */
export function RuleViolationAlert({
  violations,
  capacity,
  ready,
}: {
  violations: string[];
  capacity?: CapacityInfo | null;
  /** When true and there are no violations, show the green "ready" confirmation. */
  ready?: boolean;
}) {
  const hasViolations = violations.length > 0;

  return (
    <AnimatePresence mode="wait" initial={false}>
      {hasViolations ? (
        <motion.div
          key="violations"
          className="rule-violation"
          variants={violationMotion}
          initial="hidden"
          animate="visible"
          exit="hidden"
          transition={violationTransition}
        >
          <div className="rule-violation-title">
            <AlertTriangle className="size-4" />
            Dispatch blocked
          </div>

          {capacity && (
            <div className="mb-2 space-y-0.5 text-sm">
              <div className="flex justify-between tabular">
                <span className="text-muted-foreground">Vehicle Capacity</span>
                <span className="font-medium">{capacity.capacity} kg</span>
              </div>
              <div className="flex justify-between tabular">
                <span className="text-muted-foreground">Cargo Weight</span>
                <span className="font-medium">{capacity.cargoWeight} kg</span>
              </div>
            </div>
          )}

          <div className="space-y-1">
            {violations.map((v, i) => (
              <div className="rule-violation-line" key={i}>
                <X className="x size-4 mt-0.5" />
                <span>{v}</span>
              </div>
            ))}
          </div>
        </motion.div>
      ) : ready ? (
        <motion.div
          key="ready"
          className="rule-ok"
          variants={violationMotion}
          initial="hidden"
          animate="visible"
          exit="hidden"
          transition={violationTransition}
        >
          <CheckCircle2 className="size-4" />
          All rules satisfied — ready to dispatch.
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
