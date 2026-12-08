"use client";

import { Download, RotateCcw, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { OBSERVATION_TYPE_LABELS, SITES, STATUSES } from "@/data/config";
import type { ObservationFilters as Filters } from "@/types/observation";

export function ObservationFilters({
  filters,
  onChange,
  onReset,
  onExport,
  canReset,
}: {
  filters: Filters;
  onChange: (filters: Filters) => void;
  onReset: () => void;
  onExport: () => void;
  canReset: boolean;
}) {
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => onChange({ ...filters, [key]: value });
  const rangeError = filters.from && filters.to && filters.from > filters.to;

  return (
    <div className="space-y-3">
      <div className="rounded-[14px] border border-line bg-white p-4 shadow-card sm:p-5">
        <div className="grid grid-cols-2 items-end gap-3 md:grid-cols-[minmax(0,1fr)_170px_170px_auto]">
          <Field label="Chantier" htmlFor="flt-site" className="col-span-2 md:col-span-1">
            <NativeSelect id="flt-site" value={filters.site} onChange={(e) => set("site", e.target.value as Filters["site"])}>
              <option value="">Tous les chantiers</option>
              {SITES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Du" htmlFor="flt-from">
            <Input
              id="flt-from"
              type="date"
              value={filters.from}
              max={filters.to || undefined}
              onChange={(e) => set("from", e.target.value)}
              aria-invalid={rangeError ? true : undefined}
            />
          </Field>
          <Field label="Au" htmlFor="flt-to">
            <Input
              id="flt-to"
              type="date"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(e) => set("to", e.target.value)}
              aria-invalid={rangeError ? true : undefined}
            />
          </Field>
          <Button
            variant="secondary"
            onClick={onReset}
            disabled={!canReset}
            className="col-span-2 md:col-span-1"
            title="Réinitialiser tous les filtres"
          >
            <RotateCcw /> <span className="md:sr-only lg:not-sr-only">Réinitialiser</span>
          </Button>
        </div>
        {rangeError ? (
          <p role="alert" className="mt-2 text-xs font-medium text-danger">
            La date de début doit précéder la date de fin.
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-faint" aria-hidden />
          <Input
            type="search"
            aria-label="Rechercher une observation"
            placeholder="Rechercher une observation, une référence, une zone…"
            value={filters.search}
            onChange={(e) => set("search", e.target.value)}
            className="pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
          />
          {filters.search ? (
            <button
              type="button"
              onClick={() => set("search", "")}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-ink-faint hover:text-ink"
              aria-label="Effacer la recherche"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-2.5 md:flex">
          <NativeSelect
            aria-label="Filtrer par statut"
            value={filters.status}
            onChange={(e) => set("status", e.target.value as Filters["status"])}
            wrapperClassName="md:w-44"
          >
            <option value="">Tous les statuts</option>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </NativeSelect>
          <NativeSelect
            aria-label="Filtrer par type d'observation"
            value={filters.type}
            onChange={(e) => set("type", e.target.value as Filters["type"])}
            wrapperClassName="md:w-52"
          >
            <option value="">Tous les types</option>
            <option value="anomalie">{OBSERVATION_TYPE_LABELS.anomalie}</option>
            <option value="bonne_pratique">{OBSERVATION_TYPE_LABELS.bonne_pratique}</option>
          </NativeSelect>
          <Button variant="secondary" onClick={onExport} className="col-span-2">
            <Download /> Exporter CSV
          </Button>
        </div>
      </div>
    </div>
  );
}
