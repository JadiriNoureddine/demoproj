"use client";

import { useState } from "react";
import { toast } from "sonner";
import { SiteFormFields } from "@/components/sites/site-form";
import { Button } from "@/components/ui/button";
import { DialogBody, DialogFooter } from "@/components/ui/dialog";
import { useSites } from "@/hooks/use-sites";
import { updateSite } from "@/lib/sites/site-actions";
import { validateSiteInput, type SiteInput } from "@/lib/sites/site-logic";
import type { ConstructionSite } from "@/types/site";

export function SiteInformationTab({ site, onClose }: { site: ConstructionSite; onClose: () => void }) {
  const { items } = useSites();
  const [values, setValues] = useState<SiteInput>({ name: site.name, location: site.location, description: site.description, status: site.status });
  const [submitted, setSubmitted] = useState(false);
  const errors = submitted ? validateSiteInput(values, items, site.id) : {};

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(validateSiteInput(values, items, site.id)).length) return;
    try {
      const saved = updateSite(site.id, values);
      toast.success("Chantier modifié", { description: `${saved.name} · les enregistrements liés restent rattachés.` });
      onClose();
    } catch (error) {
      toast.error("Enregistrement impossible", { description: error instanceof Error ? error.message : undefined });
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <DialogBody>
        <SiteFormFields idPrefix="site-edit" values={values} errors={errors} onChange={setValues} />
        <p className="mt-4 text-xs text-ink-muted">
          Identifiant stable : <code className="rounded bg-surface-muted px-1.5 py-0.5">{site.id}</code> — un renommage conserve toutes les
          observations, matériels, inspections, fiches du personnel et bilans rattachés.
        </p>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="secondary" onClick={onClose}>Annuler</Button>
        <Button type="submit">Enregistrer</Button>
      </DialogFooter>
    </form>
  );
}
