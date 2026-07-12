/**
 * ALL Framer Motion variants live here (§14) — one source of truth, mirroring the
 * globals.css discipline. Transform + opacity only; height:auto is allowed only for
 * the tiny rule-violation box. Duration ceiling 250ms (700ms for KPI count-up).
 */
import type { Variants, Transition } from "framer-motion";

export const EASE_OUT: Transition["ease"] = "easeOut";

/** Sanctioned #1 — status badge morph (used inside StatusBadge). */
export const statusBadgeMotion = {
  initial: { opacity: 0, scale: 0.92 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.92 },
  transition: { duration: 0.18, ease: EASE_OUT } satisfies Transition,
};

/** Sanctioned #3 — rule-violation box slides down + fades in. */
export const violationMotion: Variants = {
  hidden: { opacity: 0, height: 0, y: -6 },
  visible: { opacity: 1, height: "auto", y: 0 },
};
export const violationTransition: Transition = { duration: 0.2, ease: EASE_OUT };

/** Sanctioned #4 — 150ms page-content fade. */
export const pageTransition = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  transition: { duration: 0.15, ease: EASE_OUT } satisfies Transition,
};

/** KPI count-up timing (§14 #2). */
export const COUNT_UP_MS = 700;
