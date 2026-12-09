"use client";

import { siteNameOf } from "@/lib/sites/site-store";
import { useState } from "react";
import { LoaderCircle, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { ImageUploader, NO_IMAGE } from "@/components/observations/image-uploader";
import { ResponsibleSelect } from "@/components/personnel/responsible-select";
import { PRIORITIES, STATUSES, UNASSIGNED_LABEL } from "@/data/config";
import { useToday } from "@/hooks/use-today";
import { saveCorrection } from "@/lib/observation-actions";
import type { AnomalyObservation, ImageValue, Priority, Status } from "@/types/observation";

/**
 * Action corrective : affectation, priorité, statut, description,
 * photo « après » et date de clôture effective.
 */
export function CorrectionDialog({
  open,
  onOpenChange,
  observation,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  observation: AnomalyObservation;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="md"
        title={observation.correction ? "Modifier l'action corrective" : "Ajouter une correction"}
        description={`${observation.id} · ${siteNameOf(observation.site)} — ${observation.zone}`}
      >
        <CorrectionForm observation={observation} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function CorrectionForm({ observation, onDone }: { observation: AnomalyObservation; onDone: () => void }) {
  const today = useToday();
  const [responsible, setResponsible] = useState(observation.responsible);
  const [responsibleId, setResponsibleId] = useState<string | null>(observation.responsibleId ?? null);
  const [priority, setPriority] = useState<Priority>(observation.priority);
  const [status, setStatus] = useState<Status>(observation.status === "À traiter" ? "En cours" : observation.status);
  const [description, setDescription] = useState(observation.correction?.description ?? "");
  const [photo, setPhoto] = useState<ImageValue>(
    observation.correction?.photoId ? { kind: "existing", ref: observation.correction.photoId } : NO_IMAGE,
  );
  const [closedAt, setClosedAt] = useState(observation.closedAt ?? today);
  const [errors, setErrors] = useState<{ description?: string; closedAt?: string }>({});
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const found: typeof errors = {};
    if (description.trim().length < 5) found.description = "Décrivez l'action corrective réalisée ou prévue (5 caractères minimum).";
    if (status === "Clôturée") {
      if (!closedAt) found.closedAt = "Indiquez la date de clôture effective.";
      else if (closedAt < observation.date) found.closedAt = "La clôture ne peut pas précéder la date de l'observation.";
      else if (closedAt > today) found.closedAt = "La date de clôture ne peut pas être dans le futur.";
    }
    setErrors(found);
    if (Object.keys(found).length) {
      toast.error("Veuillez compléter l'action corrective.");
      return;
    }
    setSaving(true);
    try {
      await saveCorrection(observation, { responsible, responsibleId, priority, status, description, photo, closedAt, recordedAt: today });
      toast.success(status === "Clôturée" ? "Correction enregistrée et observation clôturée" : "Action corrective enregistrée", {
        description: observation.id,
      });
      onDone();
    } catch (error) {
      toast.error("Enregistrement impossible", {
        description: error instanceof Error ? error.message : "Une erreur inattendue est survenue.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <DialogBody className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Responsable" htmlFor="c-responsible" className="sm:col-span-2">
            <ResponsibleSelect
              id="c-responsible"
              value={responsible}
              responsibleId={responsibleId}
              site={observation.site}
              emptyLabel={UNASSIGNED_LABEL}
              onChange={(name, id) => {
                setResponsible(name);
                setResponsibleId(id);
              }}
            />
          </Field>
          <Field label="Priorité" htmlFor="c-priority">
            <NativeSelect id="c-priority" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
              {PRIORITIES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Statut" htmlFor="c-status">
            <NativeSelect id="c-status" value={status} onChange={(e) => setStatus(e.target.value as Status)}>
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </NativeSelect>
          </Field>
        </div>
        <Field label="Description de l'action corrective" htmlFor="c-description" required error={errors.description}>
          <Textarea
            id="c-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Mesures mises en œuvre, moyens engagés, vérification réalisée…"
            aria-invalid={errors.description ? true : undefined}
            maxLength={1500}
          />
        </Field>
        <Field label="Photo de la correction" htmlFor="c-photo" hint="Facultatif — photo « après » montrant la situation corrigée.">
          <ImageUploader id="c-photo" label="Photo de la correction" value={photo} onChange={setPhoto} />
        </Field>
        {status === "Clôturée" ? (
          <Field label="Date de clôture effective" htmlFor="c-closedAt" required error={errors.closedAt}>
            <Input
              id="c-closedAt"
              type="date"
              value={closedAt}
              min={observation.date}
              max={today || undefined}
              onChange={(e) => setClosedAt(e.target.value)}
              aria-invalid={errors.closedAt ? true : undefined}
            />
          </Field>
        ) : (
          <p className="rounded-lg bg-surface-muted px-4 py-3 text-xs text-ink-muted">
            Sélectionnez le statut « Clôturée » pour enregistrer la date de clôture effective, ou utilisez le bouton
            « Clôturer » depuis la fiche.
          </p>
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="secondary" onClick={onDone} disabled={saving}>
          Annuler
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? <LoaderCircle className="animate-spin" /> : <Save />}
          Enregistrer la correction
        </Button>
      </DialogFooter>
    </form>
  );
}
