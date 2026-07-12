"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/shared/form-field";
import type { Trip } from "@/types/db";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

interface Props {
  trip: Trip | null;
  onOpenChange: (o: boolean) => void;
  onCompleted: (t: Trip) => void;
}

export function CompleteTripDialog({ trip, onOpenChange, onCompleted }: Props) {
  const [endOdo, setEndOdo] = useState("");
  const [fuel, setFuel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (trip) {
      setEndOdo(trip.start_odometer != null ? String(trip.start_odometer) : "");
      setFuel("");
      setError(null);
    }
  }, [trip]);

  async function submit() {
    if (!trip) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/trips/${trip.id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ end_odometer: endOdo, fuel_consumed: fuel || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not complete trip");
        return;
      }
      toast.success(`${trip.trip_code} completed`);
      onCompleted(data.trip);
      onOpenChange(false);
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={!!trip} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Complete {trip?.trip_code}</DialogTitle>
          <DialogDescription>
            {trip?.source} → {trip?.destination}. The end odometer is written back to{" "}
            {trip?.vehicle_name}; distance is derived automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <Field
            label="End odometer (km)"
            htmlFor="endodo"
            error={error ?? undefined}
            hint={trip?.start_odometer != null ? `Start odometer was ${trip.start_odometer} km` : undefined}
          >
            <Input
              id="endodo"
              type="number"
              min="0"
              step="0.01"
              value={endOdo}
              onChange={(e) => setEndOdo(e.target.value)}
              aria-invalid={!!error}
            />
          </Field>
          <Field label="Fuel consumed (litres, optional)" htmlFor="fuel">
            <Input id="fuel" type="number" min="0" step="0.01" value={fuel} onChange={(e) => setFuel(e.target.value)} />
          </Field>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={submit} disabled={saving}>
            {saving && <Loader2 className="animate-spin" />}
            Complete trip
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
