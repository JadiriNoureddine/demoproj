"use client";

import { SiteSelect } from "@/components/sites/site-select";
import { assignableOrDefault } from "@/lib/sites/site-store";
import { useState } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { compatibleTemplates, defaultTemplateFor, findChecklistTemplate, isTemplateCompatible } from "@/data/checklists";
import { DEFAULT_REPORTER_COMPANY } from "@/data/config";
import { EQUIPMENT_KIND_LABELS, EQUIPMENT_TYPES } from "@/data/equipment-config";
import { useToday } from "@/hooks/use-today";
import { formatDate } from "@/lib/dates";
import { isReferenceTaken, saveEquipment, type EquipmentInput } from "@/lib/equipment/equipment-actions";
import { computeNextInspection } from "@/lib/equipment/schedule";
import type { Equipment, EquipmentKind } from "@/types/equipment";
import type { Site } from "@/types/observation";

type Values = Omit<EquipmentInput, "inspectionFrequency"> & { inspectionFrequency: string };
type Errors = Partial<Record<keyof Values, string>>;

function kindOf(type: string): EquipmentKind {
  return EQUIPMENT_TYPES.find((t) => t.label === type)?.kind ?? "materiel";
}

export function EquipmentFormDialog({
  open,
  onOpenChange,
  equipment,
  defaultSite,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  equipment: Equipment | null;
  defaultSite?: Site | "";
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="lg"
        title={equipment ? `Modifier — ${equipment.name}` : "Ajouter matériel / zone"}
        description={
          equipment
            ? `${equipment.reference} · ${equipment.site}`
            : "Enregistrez un matériel ou une zone à inspecter périodiquement."
        }
      >
        <EquipmentForm equipment={equipment} defaultSite={defaultSite} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function EquipmentForm({ equipment, defaultSite, onDone }: { equipment: Equipment | null; defaultSite?: Site | ""; onDone: () => void }) {
  const today = useToday();
  const [values, setValues] = useState<Values>(() => {
    if (equipment) return { ...equipment, inspectionFrequency: String(equipment.inspectionFrequency) };
    const type = EQUIPMENT_TYPES[0].label;
    return {
      name: "",
      kind: "materiel",
      type,
      reference: "",
      manufacturer: "",
      chassisNumber: "",
      company: DEFAULT_REPORTER_COMPANY,
      site: assignableOrDefault(defaultSite),
      inspectionFrequency: "10",
      firstInspectionDate: today,
      checklistTemplateId: defaultTemplateFor("materiel", type)?.id ?? "",
    };
  });
  const [errors, setErrors] = useState<Errors>({});
  const zone = values.kind === "zone";
  const templates = compatibleTemplates(values.kind, values.type);

  function set<K extends keyof Values>(key: K, value: Values[K]) {
    setValues((v) => {
      const next = { ...v, [key]: value };
      if (key === "type") {
        next.kind = kindOf(String(value));
        const current = findChecklistTemplate(next.checklistTemplateId);
        if (!current || !isTemplateCompatible(current, next.kind, next.type)) {
          next.checklistTemplateId = defaultTemplateFor(next.kind, next.type)?.id ?? "";
        }
      }
      return next;
    });
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  const frequency = Number(values.inspectionFrequency);
  const frequencyValid = Number.isInteger(frequency) && frequency >= 1 && frequency <= 365;
  const preview =
    frequencyValid && values.firstInspectionDate
      ? computeNextInspection(equipment?.lastInspectionDate ?? null, frequency, values.firstInspectionDate)
      : null;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const e: Errors = {};
    if (!values.name.trim()) e.name = "Indiquez le nom du matériel ou de la zone.";
    if (!values.reference.trim()) e.reference = "Indiquez la référence interne.";
    else if (isReferenceTaken(values.reference, equipment?.id)) e.reference = "Cette référence interne est déjà utilisée.";
    if (!zone && !values.manufacturer.trim()) e.manufacturer = "Indiquez le fabricant (facultatif pour une zone).";
    if (!zone && !values.chassisNumber.trim()) e.chassisNumber = "Indiquez le numéro de châssis (facultatif pour une zone).";
    if (!values.company.trim()) e.company = "Indiquez la société.";
    if (!frequencyValid) e.inspectionFrequency = "La fréquence doit être un nombre entier de jours entre 1 et 365.";
    if (!values.firstInspectionDate) e.firstInspectionDate = "Indiquez la date de la première inspection.";
    const template = findChecklistTemplate(values.checklistTemplateId);
    if (!template || !isTemplateCompatible(template, values.kind, values.type)) {
      e.checklistTemplateId = "Sélectionnez un modèle de checklist compatible.";
    }
    setErrors(e);
    if (Object.keys(e).length) {
      toast.error("Formulaire incomplet", { description: "Veuillez corriger les champs signalés en rouge." });
      return;
    }
    try {
      const saved = saveEquipment({ ...values, inspectionFrequency: frequency }, equipment ?? undefined);
      toast.success(equipment ? "Matériel mis à jour" : "Matériel ajouté", { description: `${saved.reference} · ${saved.name}` });
      onDone();
    } catch (error) {
      toast.error("Enregistrement impossible", { description: error instanceof Error ? error.message : undefined });
    }
  }

  const inv = (k: keyof Values) => (errors[k] ? true : undefined);

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <DialogBody>
        <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
          <Field label="Nom du matériel / zone" htmlFor="eq-name" required error={errors.name}>
            <Input id="eq-name" value={values.name} onChange={(e) => set("name", e.target.value)} placeholder="Ex. Pelle hydraulique" aria-invalid={inv("name")} maxLength={80} />
          </Field>
          <Field label="Type de matériel / zone" htmlFor="eq-type" required hint={`Nature : ${EQUIPMENT_KIND_LABELS[values.kind]}`}>
            <NativeSelect id="eq-type" value={values.type} onChange={(e) => set("type", e.target.value)}>
              {(["materiel", "zone"] as const).map((kind) => (
                <optgroup key={kind} label={kind === "materiel" ? "Matériels" : "Zones"}>
                  {EQUIPMENT_TYPES.filter((t) => t.kind === kind).map((t) => (
                    <option key={t.label}>{t.label}</option>
                  ))}
                </optgroup>
              ))}
              {!EQUIPMENT_TYPES.some((t) => t.label === values.type) ? <option>{values.type}</option> : null}
            </NativeSelect>
          </Field>
          <Field label="Référence interne" htmlFor="eq-ref" required error={errors.reference}>
            <Input id="eq-ref" value={values.reference} onChange={(e) => set("reference", e.target.value)} placeholder="Ex. PE520" aria-invalid={inv("reference")} maxLength={30} />
          </Field>
          <Field label="Société" htmlFor="eq-company" required error={errors.company}>
            <Input id="eq-company" value={values.company} onChange={(e) => set("company", e.target.value)} aria-invalid={inv("company")} maxLength={80} />
          </Field>
          <Field label="Fabricant" htmlFor="eq-maker" required={!zone} error={errors.manufacturer} hint={zone ? "Facultatif pour une zone." : undefined}>
            <Input id="eq-maker" value={values.manufacturer} onChange={(e) => set("manufacturer", e.target.value)} aria-invalid={inv("manufacturer")} maxLength={60} />
          </Field>
          <Field label="Numéro de châssis" htmlFor="eq-chassis" required={!zone} error={errors.chassisNumber} hint={zone ? "Facultatif pour une zone." : undefined}>
            <Input id="eq-chassis" value={values.chassisNumber} onChange={(e) => set("chassisNumber", e.target.value)} aria-invalid={inv("chassisNumber")} maxLength={40} />
          </Field>
          <Field label="Chantier" htmlFor="eq-site" required>
            <SiteSelect id="eq-site" mode="assign" value={values.site} current={equipment?.site} onChange={(s) => set("site", s)} />
          </Field>
          <Field label="Fréquence d'inspection (jours)" htmlFor="eq-freq" required error={errors.inspectionFrequency} hint="Ajustable selon les risques.">
            <Input
              id="eq-freq"
              type="number"
              inputMode="numeric"
              min={1}
              max={365}
              step={1}
              value={values.inspectionFrequency}
              onChange={(e) => set("inspectionFrequency", e.target.value)}
              aria-invalid={inv("inspectionFrequency")}
            />
          </Field>
          <Field
            label="Date de la première inspection"
            htmlFor="eq-first"
            required
            error={errors.firstInspectionDate}
            hint={equipment?.lastInspectionDate ? "Déjà inspecté : la prochaine date est calculée depuis la dernière inspection." : undefined}
          >
            <Input id="eq-first" type="date" value={values.firstInspectionDate} onChange={(e) => set("firstInspectionDate", e.target.value)} aria-invalid={inv("firstInspectionDate")} />
          </Field>
          <Field label="Modèle de checklist" htmlFor="eq-template" required error={errors.checklistTemplateId}>
            <NativeSelect id="eq-template" value={values.checklistTemplateId} onChange={(e) => set("checklistTemplateId", e.target.value)} aria-invalid={inv("checklistTemplateId")}>
              {templates.length === 0 ? <option value="">Aucun modèle compatible</option> : null}
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} · {t.checkpoints.length} points
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>
        <p className="mt-5 rounded-lg bg-surface-muted px-4 py-3 text-sm text-ink-soft">
          {preview ? (
            <>
              Prochaine inspection prévue : <strong>{formatDate(preview)}</strong>
              {frequencyValid ? ` · tous les ${frequency} jours` : null}
            </>
          ) : (
            "La prochaine inspection sera calculée à partir de la fréquence et de la première date."
          )}
          <span className="mt-1 block text-xs text-ink-muted">
            Planning indicatif : il ne certifie pas la conformité réglementaire.
          </span>
        </p>
      </DialogBody>
      <DialogFooter>
        <Button variant="secondary" onClick={onDone}>
          Annuler
        </Button>
        <Button type="submit">
          <Save /> Enregistrer
        </Button>
      </DialogFooter>
    </form>
  );
}
