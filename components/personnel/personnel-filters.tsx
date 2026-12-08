"use client";

import { RefreshCw, Search, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { TrainingLegend } from "@/components/personnel/training-status-card";
import { SITES } from "@/data/config";
import type { Site } from "@/types/observation";

/** Carte de recherche : chantier, recherche, actualisation, ajout, consigne et légende. */
export function PersonnelFilters({
  site,
  onSiteChange,
  search,
  onSearchChange,
  onRefresh,
  onAdd,
}: {
  site: Site | "";
  onSiteChange: (site: Site | "") => void;
  search: string;
  onSearchChange: (value: string) => void;
  onRefresh: () => void;
  onAdd: () => void;
}) {
  return (
    <section className="mt-7 rounded-[15px] border border-[#e8ecee] bg-white p-5 shadow-card sm:p-6" aria-label="Recherche du personnel">
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
        <Field label="Chantier" htmlFor="per-site" className="md:w-[255px]">
          <NativeSelect id="per-site" value={site} onChange={(e) => onSiteChange(e.target.value as Site | "")}>
            <option value="">Tous les chantiers</option>
            {SITES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Rechercher" htmlFor="per-search" className="md:w-[320px]">
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-faint" />
            <Input
              id="per-search"
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Nom, CIN, fonction, entreprise"
              className="pl-9"
              autoComplete="off"
            />
          </div>
        </Field>
        <Button variant="secondary" onClick={onRefresh} className="md:mb-0">
          <RefreshCw /> Actualiser
        </Button>
        <Button size="lg" onClick={onAdd} className="w-full md:ml-auto md:w-auto">
          <UserPlus className="size-5" /> Ajouter une personne
        </Button>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-ink-muted">
        Une seule date par rubrique : l&apos;échéance. Cliquez sur une personne ou une formation pour consulter ses justificatifs.
      </p>
      <TrainingLegend className="mt-3" />
    </section>
  );
}
