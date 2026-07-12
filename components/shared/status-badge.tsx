"use client";

import { AnimatePresence, motion } from "framer-motion";
import { STATUS_LABELS, type AnyStatus } from "@/types/domain";

/**
 * THE one status component for the whole app (§6). Sets data-status; CSS colours it.
 * Never write per-status color logic anywhere else.
 *
 * Animation (§14, sanctioned #1 — "the money moment"): keying the motion.span on
 * `status` remounts it when status changes, cross-fading colour with a subtle scale
 * pulse. When a judge clicks Dispatch, the vehicle AND driver badges morph in place —
 * they *see* the atomic transaction. This is the only place this animation lives.
 */
export function StatusBadge({ status }: { status: AnyStatus }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={status}
        className="status-badge"
        data-status={status}
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.92 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
      >
        {STATUS_LABELS[status]}
      </motion.span>
    </AnimatePresence>
  );
}
