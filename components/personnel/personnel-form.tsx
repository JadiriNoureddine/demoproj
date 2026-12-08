"use client";

import { useState } from "react";
import { ArchiveRestore, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { SITES } from "@/data/config";
import { DEFAULT_PERSON_COMPANY, JOB_TITLES } from "@/data/personnel-config";
import { savePerson, validatePersonInput, type PersonErrors, type PersonInput } from "@/lib/personnel/personnel-actions";
import { findDeletedCinOwner, fullName } from "@/lib/personnel/personnel-logic";
import { personnelCollection } from "@/lib/stores";
import type { Site } from "@/types/observation";
import type { Person } from "@/types/personnel";

export type PersonFormMode = { kind: "create" } | { kind: "edit"; person: Person } | { kind: "restore"; person: Person };

/** Fenêtre « Ajouter une personne », modification d'une fiche, ou restauration avec nouvelle CIN. */
export function PersonnelForm({
  mode,
  defaultSite,
  onOpenChange,
  onSaved,
}: {
  mode: PersonFormMode | null;
  defaultSite?: Site | "";
  onOpenChange: (open: boolean) => void;
  onSaved?: (person: Person) => void;
}) {
  const person = mode && mode.kind !== "create" ? mode.person : null;
  const title = !mode
    ? ""
    : mode.kind === "create"
      ? "Ajouter une personne"
      : mode.kind === "edit"
        ? `Modifier — ${fullName(mode.person)}`
        : `Restaurer — ${fullName(mode.person)}`;
  return (
    <Dialog open={!!mode} onOpenChange={onOpenChange}>
      {mode ? (
        <DialogContent
          size="md"
          title={title}
          description={
            mode.kind === "create"
              ? "Les 24 rubriques de formation seront créées « À renseigner »."
              : mode.kind === "edit"
                ? "Les rubriques de formation et les justificatifs ne sont pas modifiés."
                : "La CIN de cette fiche est utilisée par une fiche active : indiquez la CIN correcte pour la restaurer."
          }
        >
          <PersonForm
            key={person?.id ?? "new"}
            mode={mode}
            defaultSite={defaultSite}
            onDone={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

function PersonForm({
  mode,
  defaultSite,
  onDone,
  onSaved,
}: {
  mode: PersonFormMode;
  defaultSite?: Site | "";
  onDone: () => void;
  onSaved?: (person: Person) => void;
}) {
  const previous = mode.kind === "create" ? undefined : mode.person;
  const [values, setValues] = useState<PersonInput>(() =>
    previous
      ? {
          firstName: previous.firstName,
          lastName: previous.lastName,
          cin: previous.cin,
          jobTitle: previous.jobTitle,
          company: previous.company,
          siteId: previous.siteId,
        }
      : { firstName: "", lastName: "", cin: "", jobTitle: "", company: DEFAULT_PERSON_COMPANY, siteId: defaultSite || SITES[0] },
  );
  const [errors, setErrors] = useState<PersonErrors>(() =>
    mode.kind === "restore" ? validatePersonInput(values, personnelCollection.items(), previous?.id) : {},
  );

  function set<K extends keyof PersonInput>(key: K, value: PersonInput[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  const inTrash = mode.kind === "create" ? findDeletedCinOwner(personnelCollection.items(), values.cin) : undefined;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const found = validatePersonInput(values, personnelCollection.items(), previous?.id);
    setErrors(found);
    if (Object.keys(found).length) {
      toast.error("Formulaire incomplet", { description: "Veuillez corriger les champs signalés en rouge." });
      return;
    }
    try {
      const saved = savePerson(values, previous, { restore: mode.kind === "restore" });
      toast.success(
        mode.kind === "create" ? "Personne ajoutée" : mode.kind === "edit" ? "Fiche mise à jour" : "Fiche restaurée",
        { description: `${fullName(saved)} · ${saved.cin}` },
      );
      onSaved?.(saved);
      onDone();
    } catch (error) {
      toast.error("Enregistrement impossible", { description: error instanceof Error ? error.message : undefined });
    }
  }

  const inv = (k: keyof PersonInput) => (errors[k] ? true : undefined);

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <DialogBody>
        <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
          <Field label="Nom" htmlFor="pf-last" required error={errors.lastName}>
            <Input id="pf-last" value={values.lastName} onChange={(e) => set("lastName", e.target.value)} aria-invalid={inv("lastName")} maxLength={60} autoComplete="off" />
          </Field>
          <Field label="Prénom" htmlFor="pf-first" required error={errors.firstName}>
            <Input id="pf-first" value={values.firstName} onChange={(e) => set("firstName", e.target.value)} aria-invalid={inv("firstName")} maxLength={60} autoComplete="off" />
          </Field>
          <Field
            label="CIN"
            htmlFor="pf-cin"
            required
            error={errors.cin}
            hint={
              inTrash
                ? `Une fiche avec cette CIN se trouve dans la corbeille (${fullName(inTrash)}). Vous pouvez plutôt la restaurer.`
                : "Unique parmi les fiches actives (majuscules, espaces et tirets ignorés)."
            }
          >
            <Input id="pf-cin" value={values.cin} onChange={(e) => set("cin", e.target.value)} aria-invalid={inv("cin")} maxLength={20} autoComplete="off" className="font-mono uppercase" />
          </Field>
          <Field label="Fonction" htmlFor="pf-job" required error={errors.jobTitle}>
            <Input id="pf-job" list="pf-job-list" value={values.jobTitle} onChange={(e) => set("jobTitle", e.target.value)} aria-invalid={inv("jobTitle")} maxLength={60} autoComplete="off" />
            <datalist id="pf-job-list">
              {JOB_TITLES.map((j) => (
                <option key={j} value={j} />
              ))}
            </datalist>
          </Field>
          <Field label="Entreprise" htmlFor="pf-company" required error={errors.company}>
            <Input id="pf-company" value={values.company} onChange={(e) => set("company", e.target.value)} aria-invalid={inv("company")} maxLength={80} />
          </Field>
          <Field label="Chantier" htmlFor="pf-site" required>
            <NativeSelect id="pf-site" value={values.siteId} onChange={(e) => set("siteId", e.target.value as Site)}>
              {SITES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </NativeSelect>
          </Field>
        </div>
        <p className="mt-5 rounded-lg bg-surface-muted px-4 py-3 text-xs text-ink-muted">
          Données fictives uniquement. Aucune personne n&apos;est déclarée formée ou apte automatiquement.
        </p>
      </DialogBody>
      <DialogFooter>
        <Button variant="secondary" onClick={onDone}>
          Annuler
        </Button>
        <Button type="submit">
          {mode.kind === "restore" ? <ArchiveRestore /> : <Save />}
          {mode.kind === "restore" ? "Enregistrer et restaurer" : "Enregistrer"}
        </Button>
      </DialogFooter>
    </form>
  );
}
