import { Check, X } from "lucide-react";
import type { TripStatus } from "@/types/domain";

const FLOW: TripStatus[] = ["DRAFT", "DISPATCHED", "COMPLETED"];
const LABELS: Record<TripStatus, string> = {
  DRAFT: "Draft",
  DISPATCHED: "Dispatched",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

/** Draft → Dispatched → Completed progress, with a Cancelled terminal state (§7.5). */
export function LifecycleStepper({ status }: { status: TripStatus }) {
  if (status === "CANCELLED") {
    return (
      <div className="stepper">
        <div className="step" data-state="done">
          <span className="step-dot"><Check className="size-3" /></span>
          Draft
        </div>
        <div className="step-line" data-filled="true" />
        <div className="step" data-state="cancelled">
          <span className="step-dot"><X className="size-3" /></span>
          Cancelled
        </div>
      </div>
    );
  }

  const currentIdx = FLOW.indexOf(status);
  return (
    <div className="stepper">
      {FLOW.map((s, i) => {
        const state = i < currentIdx ? "done" : i === currentIdx ? "current" : "todo";
        return (
          <div key={s} className="flex items-center gap-1">
            <div className="step" data-state={state}>
              <span className="step-dot">
                {i < currentIdx ? <Check className="size-3" /> : i + 1}
              </span>
              {LABELS[s]}
            </div>
            {i < FLOW.length - 1 && <div className="step-line" data-filled={i < currentIdx} />}
          </div>
        );
      })}
    </div>
  );
}
