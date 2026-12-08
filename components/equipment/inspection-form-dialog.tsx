"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { ClipboardCheck, Info, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NO_IMAGE } from "@/components/observations/image-uploader";
import { InspectionCheckpoint, type CheckpointErrors } from "@/components/equipment/inspection-checkpoint";
import { InspectionProgress } from "@/components/equipment/inspection-progress";
import { findChecklistTemplate, isTemplateCompatible } from "@/data/checklists";
import { ResponsibleSelect } from "@/components/personnel/responsible-select";
import { useToday } from "@/hooks/use-today";
import { saveInspection, type CheckpointDraft, type InspectionDraft } from "@/lib/equipment/equipment-actions";
import { pluralize, randomId } from "@/lib/utils";
import type { ChecklistTemplate, Equipment } from "@/types/equipment";

export function InspectionFormDialog({ equipment, onOpenChange }: { equipment: Equipment | null; onOpenChange: (open: boolean) => void }) {
  const [dirty, setDirty] = useState(false);
  const template = equipment ? findChecklistTemplate(equipment.checklistTemplateId) : undefined;
  const compatible = !!equipment && !!template && isTemplateCompatible(template, equipment.kind, equipment.type);
  return (
    <Dialog
      open={!!equipment}
      onOpenChange={(open) => {
        if (!open) setDirty(false);
        onOpenChange(open);
      }}
    >
      {equipment ? (
        <DialogContent
          size="lg"
          title={`Inspecter — ${equipment.name}`}
          description={`${equipment.type} · ${equipment.reference} · ${equipment.company}`}
          onInteractOutside={(e) => dirty && e.preventDefault()}
        >
          {compatible ? (
            <InspectionForm equipment={equipment} template={template} onDirty={() => setDirty(true)} onDone={() => onOpenChange(false)} />
          ) : (
            <DialogBody>
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Aucun modèle de checklist compatible n&apos;est associé à ce matériel. Modifiez le matériel pour sélectionner un
                modèle adapté avant de l&apos;inspecter.
              </p>
            </DialogBody>
          )}
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

type GeneralErrors = { inspectionDate?: string; responsible?: string; correctionDeadline?: string };

function InspectionForm({
  equipment,
  template,
  onDirty,
  onDone,
}: {
  equipment: Equipment;
  template: ChecklistTemplate;
  onDirty: () => void;
  onDone: () => void;
}) {
  const today = useToday();
  const router = useRouter();
  const [draft, setDraft] = useState<InspectionDraft>(() => ({
    submissionKey: `insp-${randomId()}`,
    inspectionDate: today,
    responsible: "",
    responsibleId: null,
    correctionDeadline: "",
    checkpoints: template.checkpoints.map(
      (c): CheckpointDraft => ({ checkpointId: c.id, result: "", description: "", domain: "Sécurité (SOR)", priority: "Modérée", photo: NO_IMAGE }),
    ),
  }));
  const [errors, setErrors] = useState<GeneralErrors>({});
  const [cpErrors, setCpErrors] = useState<Record<string, CheckpointErrors>>({});
  const [saving, setSaving] = useState(false);

  const done = draft.checkpoints.filter((c) => c.result).length;
  const nonConforming = draft.checkpoints.filter((c) => c.result === "non_conforme").length;

  const updateCheckpoint = useCallback(
    (checkpointId: string, patch: Partial<CheckpointDraft>) => {
      setDraft((d) => ({ ...d, checkpoints: d.checkpoints.map((c) => (c.checkpointId === checkpointId ? { ...c, ...patch } : c)) }));
      setCpErrors((e) => {
        if (!e[checkpointId]) return e;
        const next = { ...e[checkpointId] };
        if (patch.result !== undefined) delete next.result;
        if (patch.description !== undefined) delete next.description;
        if (patch.photo !== undefined) delete next.photo;
        if (patch.result && patch.result !== "non_conforme") return { ...e, [checkpointId]: {} };
        return { ...e, [checkpointId]: next };
      });
      onDirty();
    },
    [onDirty],
  );

  function setGeneral<K extends "inspectionDate" | "responsible" | "correctionDeadline">(key: K, value: string) {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    onDirty();
  }

  function validate(): boolean {
    const g: GeneralErrors = {};
    if (!draft.inspectionDate) g.inspectionDate = "Indiquez une date d'inspection valide.";
    else if (today && draft.inspectionDate > today) g.inspectionDate = "La date d'inspection ne peut pas être dans le futur.";
    if (nonConforming > 0) {
      if (!draft.responsible) g.responsible = "Désignez le responsable des non-conformités.";
      if (!draft.correctionDeadline) g.correctionDeadline = "Indiquez l'échéance de correction des anomalies.";
    }
    if (draft.correctionDeadline && draft.inspectionDate && draft.correctionDeadline < draft.inspectionDate) {
      g.correctionDeadline = "L'échéance de correction ne peut pas précéder la date d'inspection.";
    }
    const c: Record<string, CheckpointErrors> = {};
    for (const cp of draft.checkpoints) {
      const e: CheckpointErrors = {};
      if (!cp.result) e.result = "Sélectionnez un résultat pour ce contrôle.";
      if (cp.result === "non_conforme") {
        if (cp.description.trim().length < 5) e.description = "Décrivez l'anomalie (5 caractères minimum).";
        if (cp.photo.kind === "none") e.photo = "Ajoutez une photo de l'anomalie.";
      }
      if (Object.keys(e).length) c[cp.checkpointId] = e;
    }
    setErrors(g);
    setCpErrors(c);
    const count = Object.keys(g).length + Object.keys(c).length;
    if (count) {
      const missing = draft.checkpoints.length - done;
      toast.error("Inspection incomplète", {
        description: missing
          ? `${pluralize(missing, "contrôle n'est pas renseigné", "contrôles ne sont pas renseignés")}. Vérifiez les champs signalés en rouge.`
          : "Vérifiez les champs signalés en rouge.",
      });
      requestAnimationFrame(() => {
        const first = document.querySelector<HTMLElement>("[data-inspection-form] [aria-invalid='true']");
        first?.focus();
        first?.scrollIntoView({ block: "center", behavior: "smooth" });
      });
      return false;
    }
    return true;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (saving || !validate()) return;
    setSaving(true);
    try {
      const { inspection, observationIds, created } = await saveInspection(equipment, draft);
      toast.success(created ? `Inspection ${inspection.id} enregistrée` : `Inspection ${inspection.id} déjà enregistrée`, {
        description: observationIds.length
          ? `${pluralize(observationIds.length, "observation créée", "observations créées")} : ${observationIds.join(", ")}`
          : "Aucune non-conformité : aucune observation créée.",
        action: observationIds.length ? { label: "Voir", onClick: () => router.push("/observations") } : undefined,
        duration: 7000,
      });
      onDone();
    } catch (error) {
      toast.error("Enregistrement impossible", {
        description: `${error instanceof Error ? error.message : "Erreur inattendue."} Aucune donnée n'a été enregistrée.`,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate data-inspection-form className="flex min-h-0 flex-1 flex-col">
      <DialogBody>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end">
          <Field label="Date d'inspection" htmlFor="insp-date" required error={errors.inspectionDate}>
            <Input
              id="insp-date"
              type="date"
              value={draft.inspectionDate}
              max={today || undefined}
              onChange={(e) => setGeneral("inspectionDate", e.target.value)}
              aria-invalid={errors.inspectionDate ? true : undefined}
            />
          </Field>
          <Field label="Responsable des non-conformités" htmlFor="insp-resp" required={nonConforming > 0} error={errors.responsible}>
            <ResponsibleSelect
              id="insp-resp"
              value={draft.responsible}
              responsibleId={draft.responsibleId}
              site={equipment.site}
              emptyLabel="Désigner un responsable"
              onChange={(name, responsibleId) => {
                setDraft((d) => ({ ...d, responsible: name, responsibleId }));
                setErrors((e) => ({ ...e, responsible: undefined }));
                onDirty();
              }}
              aria-invalid={errors.responsible ? true : undefined}
            />
          </Field>
          <Field label="Échéance de correction des anomalies" htmlFor="insp-deadline" required={nonConforming > 0} error={errors.correctionDeadline}>
            <Input
              id="insp-deadline"
              type="date"
              value={draft.correctionDeadline}
              min={draft.inspectionDate || undefined}
              onChange={(e) => setGeneral("correctionDeadline", e.target.value)}
              aria-invalid={errors.correctionDeadline ? true : undefined}
            />
          </Field>
        </div>

        <p className="mt-5 flex gap-3 rounded-xl bg-[#e8f1f2] p-4 text-[13px] leading-relaxed text-[#566b6f]">
          <Info className="mt-0.5 size-4 shrink-0 text-brand-teal" />
          En cas de non-conformité, désignez un responsable : les observations créées lui seront affectées. Aucune réponse
          n&apos;est cochée par défaut. Les contrôles conditionnels dépendent du matériel et des règles du chantier. Une
          inspection enregistrée conserve ses constats ; les corrections sont suivies dans les observations liées.
        </p>
        <p className="mt-3 text-xs text-ink-muted">
          Modèle : <strong>{template.name}</strong> — exemple de démonstration, non réglementaire.
        </p>

        <div className="mt-4">
          {template.checkpoints.map((checkpoint, index) => (
            <InspectionCheckpoint
              key={checkpoint.id}
              number={index + 1}
              checkpoint={checkpoint}
              draft={draft.checkpoints[index]}
              errors={cpErrors[checkpoint.id]}
              onChange={updateCheckpoint}
            />
          ))}
        </div>
      </DialogBody>
      <DialogFooter className="flex-col items-stretch sm:flex-row sm:items-center sm:justify-between">
        <InspectionProgress done={done} total={template.checkpoints.length} nonConforming={nonConforming} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="secondary" onClick={onDone} disabled={saving}>
            Annuler
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? <LoaderCircle className="animate-spin" /> : <ClipboardCheck />}
            Enregistrer l&apos;inspection et les anomalies
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
}
