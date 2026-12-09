"use client";

import { useState } from "react";
import { Archive, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useSites } from "@/hooks/use-sites";
import { formatDate, localDateOf } from "@/lib/dates";
import { restoreSite } from "@/lib/sites/site-actions";
import { hasNameConflict } from "@/lib/sites/site-logic";
import type { ConstructionSite } from "@/types/site";

/** Section discrète des chantiers archivés (restauration avec le même identifiant). */
export function ArchivedSitesSection({ sites }: { sites: ConstructionSite[] }) {
  const [restoring, setRestoring] = useState<ConstructionSite | null>(null);
  if (sites.length === 0) return null;
  return (
    <section aria-labelledby="archived-sites-title" className="mt-8 rounded-[15px] border border-[#e8ecee] bg-white p-5 shadow-card sm:p-6">
      <h2 id="archived-sites-title" className="flex items-center gap-2 text-lg font-bold">
        <Archive className="size-4 text-ink-muted" aria-hidden /> Chantiers archivés
      </h2>
      <p className="mt-1 text-[13px] text-ink-muted">
        Exclus des nouveaux enregistrements ; leurs données restent disponibles dans les filtres et l&apos;historique.
      </p>
      <ul className="mt-3">
        {sites.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-3 border-t border-line-soft py-3">
            <div className="min-w-[200px] flex-1">
              <p className="font-semibold">{s.name} <span className="ml-1 rounded bg-surface-muted px-1.5 py-0.5 text-[11px] font-semibold text-ink-muted">Archivé</span></p>
              <p className="text-xs text-ink-muted">{s.location || "Localisation non renseignée"} · archivé le {formatDate(localDateOf(s.archivedAt))}</p>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={() => setRestoring(s)} aria-label={`Restaurer ${s.name}`}>
              <RotateCcw className="size-4" aria-hidden /> Restaurer
            </Button>
          </li>
        ))}
      </ul>
      <RestoreSiteDialog site={restoring} onOpenChange={(open) => !open && setRestoring(null)} />
    </section>
  );
}

function RestoreSiteDialog({ site, onOpenChange }: { site: ConstructionSite | null; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={!!site} onOpenChange={onOpenChange}>
      {site ? (
        <DialogContent size="sm" title="Restaurer le chantier" description="Le chantier retrouve son identifiant d'origine et toutes ses données liées.">
          <RestoreForm site={site} onDone={() => onOpenChange(false)} />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

function RestoreForm({ site, onDone }: { site: ConstructionSite; onDone: () => void }) {
  const { items } = useSites();
  const [name, setName] = useState(site.name);
  const conflict = hasNameConflict(name, items, site.id);
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const restored = restoreSite(site.id, name);
      toast.success("Chantier restauré", { description: restored.name });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Restauration impossible.");
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <DialogBody>
        <Field label="Nom du chantier" htmlFor="restore-name" required
          error={error ?? (conflict ? "Un chantier actif porte déjà ce nom : choisissez un autre nom pour restaurer celui-ci." : undefined)}>
          <Input id="restore-name" value={name} maxLength={120} aria-invalid={conflict || error ? true : undefined}
            onChange={(e) => { setName(e.target.value); setError(null); }} />
        </Field>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="secondary" onClick={onDone}>Annuler</Button>
        <Button type="submit" disabled={conflict || !name.trim()}>Restaurer</Button>
      </DialogFooter>
    </form>
  );
}
