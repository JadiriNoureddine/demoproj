"use client";

import { useState } from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useToday } from "@/hooks/use-today";
import { closeObservation } from "@/lib/observation-actions";
import type { AnomalyObservation } from "@/types/observation";

export function CloseDialog({
  open,
  onOpenChange,
  observation,
  onAddCorrection,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  observation: AnomalyObservation;
  onAddCorrection: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm" title="Clôturer l'observation" description={observation.id}>
        <CloseForm observation={observation} onDone={() => onOpenChange(false)} onAddCorrection={onAddCorrection} />
      </DialogContent>
    </Dialog>
  );
}

function CloseForm({
  observation,
  onDone,
  onAddCorrection,
}: {
  observation: AnomalyObservation;
  onDone: () => void;
  onAddCorrection: () => void;
}) {
  const today = useToday();
  const [closedAt, setClosedAt] = useState(today);
  const [error, setError] = useState<string | undefined>();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!closedAt) return setError("Indiquez la date de clôture effective.");
    if (closedAt < observation.date) return setError("La clôture ne peut pas précéder la date de l'observation.");
    if (closedAt > today) return setError("La date de clôture ne peut pas être dans le futur.");
    try {
      closeObservation(observation, closedAt);
      toast.success("Observation clôturée", { description: observation.id });
      onDone();
    } catch (err) {
      toast.error("Clôture impossible", { description: err instanceof Error ? err.message : undefined });
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <DialogBody className="space-y-4">
        {!observation.correction ? (
          <div className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            <div>
              Aucune action corrective n&apos;est documentée pour cette observation.
              <button type="button" className="mt-1 block font-semibold underline underline-offset-2" onClick={onAddCorrection}>
                Ajouter une correction avant de clôturer
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-ink-muted">
            L&apos;action corrective est documentée. Confirmez la date de clôture effective pour clôturer l&apos;observation.
          </p>
        )}
        <Field label="Date de clôture effective" htmlFor="close-date" required error={error}>
          <Input
            id="close-date"
            type="date"
            value={closedAt}
            min={observation.date}
            max={today || undefined}
            onChange={(e) => {
              setClosedAt(e.target.value);
              setError(undefined);
            }}
            aria-invalid={error ? true : undefined}
          />
        </Field>
      </DialogBody>
      <DialogFooter>
        <Button variant="secondary" onClick={onDone}>
          Annuler
        </Button>
        <Button type="submit" variant="success">
          <CircleCheck /> Clôturer
        </Button>
      </DialogFooter>
    </form>
  );
}
