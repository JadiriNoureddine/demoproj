"use client";

import { siteNameOf } from "@/lib/sites/site-store";
import { SiteSelect } from "@/components/sites/site-select";
import { assignableOrDefault } from "@/lib/sites/site-store";
import { useRef, useState } from "react";
import { LoaderCircle, Save, ThumbsUp, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { ImageUploader, NO_IMAGE } from "@/components/observations/image-uploader";
import { ResponsibleSelect } from "@/components/personnel/responsible-select";
import {
  CATEGORIES,
  DOMAINS,
  PRIORITIES,
  SITUATIONS,
  STATUSES,
  UNASSIGNED_LABEL,
} from "@/data/config";
import { useToday } from "@/hooks/use-today";
import { createFromForm, updateFromForm } from "@/lib/observation-actions";
import {
  emptyFormValues,
  validateObservationForm,
  valuesFromObservation,
  type FormErrors,
  type ObservationFormValues,
} from "@/lib/observation-form";
import { cn } from "@/lib/utils";
import type { ImageValue, Observation, ObservationType } from "@/types/observation";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Observation à modifier ; absente pour une création. */
  observation?: Observation | null;
  onSaved?: (observation: Observation) => void;
  /**
   * Chantier imposé (accès terrain par QR code) : la liste est verrouillée sur ce chantier
   * pour éviter d'enregistrer l'observation ailleurs.
   */
  lockedSite?: string;
}

export function ObservationFormDialog({ open, onOpenChange, observation, onSaved, lockedSite }: Props) {
  const editing = !!observation;
  const [dirty, setDirty] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setDirty(false);
        onOpenChange(next);
      }}
    >
      <DialogContent
        size="lg"
        title={editing ? `Modifier l'observation ${observation.id}` : "Nouvelle observation"}
        description={
          editing
            ? "Mettez à jour les informations, l'affectation, la priorité ou le statut."
            : "Signalez une situation à corriger ou valorisez une bonne pratique."
        }
        onInteractOutside={(event) => {
          // Évite de perdre une saisie par un clic accidentel hors de la fenêtre.
          if (dirty) event.preventDefault();
        }}
      >
        <ObservationForm
          observation={observation ?? null}
          lockedSite={lockedSite}
          onDirty={() => setDirty(true)}
          onCancel={() => onOpenChange(false)}
          onSaved={(saved) => {
            setDirty(false);
            onOpenChange(false);
            onSaved?.(saved);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function ObservationForm({
  observation,
  lockedSite,
  onDirty,
  onCancel,
  onSaved,
}: {
  observation: Observation | null;
  lockedSite?: string;
  onDirty: () => void;
  onCancel: () => void;
  onSaved: (observation: Observation) => void;
}) {
  const today = useToday();
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<ObservationFormValues>(() =>
    observation
      ? valuesFromObservation(observation, today)
      : { ...emptyFormValues(today), site: lockedSite ?? assignableOrDefault(null) },
  );
  const [photo, setPhoto] = useState<ImageValue>(() =>
    observation?.photoId ? { kind: "existing", ref: observation.photoId } : NO_IMAGE,
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const corrective = values.type === "anomalie";

  function revalidate(nextValues: ObservationFormValues, nextPhoto: ImageValue) {
    if (submitted) setErrors(validateObservationForm(nextValues, nextPhoto, today));
  }

  function set<K extends keyof ObservationFormValues>(key: K, value: ObservationFormValues[K]) {
    setMany({ [key]: value } as Partial<ObservationFormValues>);
  }

  function setMany(patch: Partial<ObservationFormValues>) {
    const next = { ...values, ...patch };
    if (patch.status === "Clôturée" && !next.closedAt) next.closedAt = today;
    setValues(next);
    onDirty();
    revalidate(next, photo);
  }

  function setType(type: ObservationType) {
    set("type", type);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    const found = validateObservationForm(values, photo, today);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      toast.error("Formulaire incomplet", { description: "Veuillez corriger les champs signalés en rouge." });
      requestAnimationFrame(() => {
        formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
        formRef.current?.querySelector("[role='alert']")?.scrollIntoView({ block: "center", behavior: "smooth" });
      });
      return;
    }
    setSaving(true);
    try {
      const saved = observation
        ? await updateFromForm(observation, values, photo)
        : await createFromForm(values, photo);
      toast.success(observation ? "Observation mise à jour" : "Observation enregistrée", {
        description: `${saved.id} · ${siteNameOf(saved.site)}`,
      });
      onSaved(saved);
    } catch (error) {
      toast.error("Enregistrement impossible", {
        description: error instanceof Error ? error.message : "Une erreur inattendue est survenue.",
      });
    } finally {
      setSaving(false);
    }
  }

  const inv = (key: keyof FormErrors) => (errors[key] ? true : undefined);
  const describedBy = (key: keyof FormErrors) => (errors[key] ? `f-${key}-error` : undefined);

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <DialogBody>
        <Field label="Domaine de l'observation" htmlFor="f-domain">
          <NativeSelect id="f-domain" value={values.domain} onChange={(e) => set("domain", e.target.value as typeof values.domain)}>
            {DOMAINS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </NativeSelect>
        </Field>

        <div role="radiogroup" aria-label="Type d'observation" className="my-5 flex gap-1 rounded-lg bg-[#edf2f1] p-1">
          {(
            [
              { value: "anomalie", label: "Observation à corriger", icon: TriangleAlert, active: "text-warning" },
              { value: "bonne_pratique", label: "Bonne pratique", icon: ThumbsUp, active: "text-brand-green" },
            ] as const
          ).map((opt) => {
            const selected = values.type === opt.value;
            const Icon = opt.icon;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setType(opt.value)}
                className={cn(
                  "flex flex-1 items-center justify-center gap-2 rounded-md px-2 py-3 text-sm transition-all sm:text-[15px]",
                  selected ? `bg-white font-bold shadow-sm ${opt.active}` : "text-ink-muted hover:text-ink",
                )}
              >
                <Icon className="size-4 shrink-0" />
                {opt.label}
              </button>
            );
          })}
        </div>

        {!corrective ? (
          <p className="mb-5 flex items-start gap-2 rounded-lg border border-safety-line bg-safety-bg px-4 py-3 text-sm text-brand-green">
            <ThumbsUp className="mt-0.5 size-4 shrink-0" />
            Une bonne pratique valorise un comportement exemplaire : aucune action corrective, priorité ni échéance n&apos;est requise.
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
          <Field label="Chantier" htmlFor="f-site" required error={errors.site}>
            <SiteSelect
              id="f-site"
              mode="assign"
              value={values.site}
              current={observation?.site ?? lockedSite}
              onChange={(site) => set("site", site)}
              disabled={!!lockedSite}
              aria-invalid={inv("site")}
              aria-describedby={lockedSite ? "f-site-locked" : undefined}
            />
            {lockedSite ? (
              <p id="f-site-locked" className="mt-1.5 text-xs text-ink-muted">
                Chantier fixé par le QR code scanné.
              </p>
            ) : null}
          </Field>
          <Field label="Zone / emplacement" htmlFor="f-zone" required error={errors.zone}>
            <Input
              id="f-zone"
              value={values.zone}
              onChange={(e) => set("zone", e.target.value)}
              placeholder="Ex. Tranche 2, zone de levage"
              aria-invalid={inv("zone")}
              aria-describedby={describedBy("zone")}
              maxLength={120}
            />
          </Field>

          <Field label="Photo du constat" htmlFor="f-photo" required error={errors.photo} className="sm:col-span-2">
            <ImageUploader
              id="f-photo"
              label="Photo du constat"
              value={photo}
              invalid={!!errors.photo}
              onChange={(next) => {
                setPhoto(next);
                onDirty();
                revalidate(values, next);
              }}
            />
          </Field>

          {corrective ? (
            <div className="grid grid-cols-1 gap-4 rounded-lg border border-[#e2ebe5] bg-[#f2f7f5] p-4 sm:col-span-2 sm:grid-cols-2">
              <Field label="État de l'observation" htmlFor="f-status" required>
                <NativeSelect id="f-status" value={values.status} onChange={(e) => set("status", e.target.value as typeof values.status)}>
                  {STATUSES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </NativeSelect>
              </Field>
              {values.status === "Clôturée" ? (
                <Field label="Clôture effective" htmlFor="f-closedAt" required error={errors.closedAt}>
                  <Input
                    id="f-closedAt"
                    type="date"
                    value={values.closedAt}
                    max={today || undefined}
                    onChange={(e) => set("closedAt", e.target.value)}
                    aria-invalid={inv("closedAt")}
                    aria-describedby={describedBy("closedAt")}
                  />
                </Field>
              ) : (
                <p className="self-end pb-2.5 text-xs text-ink-muted">
                  Passez l&apos;état à « Clôturée » pour renseigner la date de clôture effective.
                </p>
              )}
            </div>
          ) : null}

          <Field label="Catégorie" htmlFor="f-category" required error={errors.category}>
            <NativeSelect
              id="f-category"
              value={values.category}
              onChange={(e) => set("category", e.target.value as typeof values.category)}
              aria-invalid={inv("category")}
              aria-describedby={describedBy("category")}
            >
              <option value="">Sélectionner une catégorie…</option>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </NativeSelect>
          </Field>

          {corrective ? (
            <Field label="Situation" htmlFor="f-situation" required error={errors.situation}>
              <NativeSelect
                id="f-situation"
                value={values.situation}
                onChange={(e) => set("situation", e.target.value as typeof values.situation)}
                aria-invalid={inv("situation")}
                aria-describedby={describedBy("situation")}
              >
                <option value="">Sélectionner une situation…</option>
                {SITUATIONS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </NativeSelect>
            </Field>
          ) : null}

          <Field label="Description" htmlFor="f-description" required error={errors.description} className="sm:col-span-2">
            <Textarea
              id="f-description"
              value={values.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Décrivez ce que vous observez, où et dans quelles conditions…"
              aria-invalid={inv("description")}
              aria-describedby={describedBy("description")}
              maxLength={1500}
            />
          </Field>

          <Field label="Personne qui signale" htmlFor="f-reporterName" required error={errors.reporterName}>
            <Input
              id="f-reporterName"
              value={values.reporterName}
              onChange={(e) => set("reporterName", e.target.value)}
              placeholder="Prénom et nom"
              autoComplete="name"
              aria-invalid={inv("reporterName")}
              aria-describedby={describedBy("reporterName")}
              maxLength={80}
            />
          </Field>
          <Field label="Société de la personne qui signale" htmlFor="f-reporterCompany" required error={errors.reporterCompany}>
            <Input
              id="f-reporterCompany"
              value={values.reporterCompany}
              onChange={(e) => set("reporterCompany", e.target.value)}
              aria-invalid={inv("reporterCompany")}
              aria-describedby={describedBy("reporterCompany")}
              maxLength={80}
            />
          </Field>

          {corrective ? (
            <Field label="Entreprise concernée par l'anomalie" htmlFor="f-concernedCompany" required error={errors.concernedCompany}>
              <Input
                id="f-concernedCompany"
                value={values.concernedCompany}
                onChange={(e) => set("concernedCompany", e.target.value)}
                placeholder="Ex. GMC, sous-traitant…"
                aria-invalid={inv("concernedCompany")}
                aria-describedby={describedBy("concernedCompany")}
                maxLength={80}
              />
            </Field>
          ) : null}

          <Field label="Date" htmlFor="f-date" required error={errors.date}>
            <Input
              id="f-date"
              type="date"
              value={values.date}
              max={today || undefined}
              onChange={(e) => set("date", e.target.value)}
              aria-invalid={inv("date")}
              aria-describedby={describedBy("date")}
            />
          </Field>

          {corrective ? (
            <>
              <Field label="Priorité" htmlFor="f-priority">
                <NativeSelect id="f-priority" value={values.priority} onChange={(e) => set("priority", e.target.value as typeof values.priority)}>
                  {PRIORITIES.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Responsable" htmlFor="f-responsible">
                <ResponsibleSelect
                  id="f-responsible"
                  value={values.responsible}
                  responsibleId={values.responsibleId}
                  site={values.site}
                  emptyLabel={UNASSIGNED_LABEL}
                  onChange={(name, responsibleId) => setMany({ responsible: name, responsibleId: responsibleId ?? "" })}
                />
              </Field>
              <Field label="Clôture prévue" htmlFor="f-dueDate" error={errors.dueDate} hint="Échéance de traitement de l'anomalie.">
                <Input
                  id="f-dueDate"
                  type="date"
                  value={values.dueDate}
                  min={values.date || undefined}
                  onChange={(e) => set("dueDate", e.target.value)}
                  aria-invalid={inv("dueDate")}
                  aria-describedby={describedBy("dueDate")}
                />
              </Field>
            </>
          ) : null}
        </div>
        <p className="mt-5 text-xs text-ink-muted">
          <span className="text-danger">*</span> Champs obligatoires
        </p>
      </DialogBody>
      <DialogFooter>
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Annuler
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? <LoaderCircle className="animate-spin" /> : <Save />}
          Enregistrer
        </Button>
      </DialogFooter>
    </form>
  );
}
