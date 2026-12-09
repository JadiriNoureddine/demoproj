"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useSites } from "@/hooks/use-sites";
import { createSite } from "@/lib/sites/site-actions";
import { validateSiteInput, type SiteInput, type SiteInputErrors } from "@/lib/sites/site-logic";
import { SITE_STATUSES, SITE_STATUS_LABELS, type ConstructionSite, type SiteStatus } from "@/types/site";

export const EMPTY_SITE_INPUT: SiteInput = { name: "", location: "", description: "", status: "actif" };

/** Champs d'un chantier (création et onglet « Informations »). */
export function SiteFormFields({
  idPrefix,
  values,
  errors,
  onChange,
}: {
  idPrefix: string;
  values: SiteInput;
  errors: SiteInputErrors;
  onChange: (values: SiteInput) => void;
}) {
  const set = <K extends keyof SiteInput>(key: K, value: SiteInput[K]) => onChange({ ...values, [key]: value });
  return (
    <div className="grid gap-4">
      <Field label="Nom du chantier" htmlFor={`${idPrefix}-name`} required error={errors.name}>
        <Input id={`${idPrefix}-name`} value={values.name} maxLength={120} aria-invalid={errors.name ? true : undefined}
          onChange={(e) => set("name", e.target.value)} placeholder="Ex. Carrière Est – Démo" />
      </Field>
      <Field label="Localisation" htmlFor={`${idPrefix}-location`} required error={errors.location}>
        <Input id={`${idPrefix}-location`} value={values.location} maxLength={120} aria-invalid={errors.location ? true : undefined}
          onChange={(e) => set("location", e.target.value)} placeholder="Ville ou zone" />
      </Field>
      <Field label="Description" htmlFor={`${idPrefix}-description`}>
        <Textarea id={`${idPrefix}-description`} value={values.description} maxLength={500} rows={3}
          onChange={(e) => set("description", e.target.value)} />
      </Field>
      <Field label="Statut" htmlFor={`${idPrefix}-status`}
        hint={values.status === "inactif" ? "Un chantier inactif n'accepte ni nouvelle affectation ni nouvelle observation ; son historique est conservé." : undefined}>
        <NativeSelect id={`${idPrefix}-status`} value={values.status} onChange={(e) => set("status", e.target.value as SiteStatus)}>
          {SITE_STATUSES.map((s) => (
            <option key={s} value={s}>{SITE_STATUS_LABELS[s]}</option>
          ))}
        </NativeSelect>
      </Field>
    </div>
  );
}

export function CreateSiteDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (open: boolean) => void; onCreated?: (site: ConstructionSite) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <DialogContent size="md" title="Créer un chantier" description="Le chantier est ajouté à l'annuaire partagé par tous les modules.">
          <CreateSiteForm onDone={() => onOpenChange(false)} onCreated={onCreated} />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

function CreateSiteForm({ onDone, onCreated }: { onDone: () => void; onCreated?: (site: ConstructionSite) => void }) {
  const { items } = useSites();
  const [values, setValues] = useState<SiteInput>(EMPTY_SITE_INPUT);
  const [submitted, setSubmitted] = useState(false);
  const errors = submitted ? validateSiteInput(values, items) : {};

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(validateSiteInput(values, items)).length) return;
    try {
      const site = createSite(values);
      toast.success("Chantier créé", { description: `${site.name} est disponible dans tous les modules.` });
      onCreated?.(site);
      onDone();
    } catch (error) {
      toast.error("Création impossible", { description: error instanceof Error ? error.message : undefined });
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <DialogBody>
        <SiteFormFields idPrefix="site-new" values={values} errors={errors} onChange={setValues} />
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="secondary" onClick={onDone}>Annuler</Button>
        <Button type="submit">Créer le chantier</Button>
      </DialogFooter>
    </form>
  );
}
