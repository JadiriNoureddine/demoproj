"use client";

import { Info, RotateCcw } from "lucide-react";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { SITES } from "@/data/config";
import { validateDateRange, type DashboardFilters as Filters } from "@/lib/dashboard/filters";
import type { Site } from "@/types/observation";

export function DashboardFilters({ filters, onChange, onReset }: { filters: Filters; onChange: (f: Filters) => void; onReset: () => void }) {
  const error = validateDateRange(filters.from, filters.to);
  const active = !!(filters.site || filters.from || filters.to);
  return (
    <section aria-label="Filtres du tableau de bord" className="rounded-xl border border-line bg-white p-4 sm:p-5">
      <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <Field label="Chantier" htmlFor="dash-site" className="col-span-2 sm:col-span-1">
          <NativeSelect id="dash-site" value={filters.site} onChange={(e) => onChange({ ...filters, site: e.target.value as Site | "" })}>
            <option value="">Tous les chantiers</option>
            {SITES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Du" htmlFor="dash-from">
          <Input id="dash-from" type="date" value={filters.from} max={filters.to || undefined} aria-invalid={!!error}
            aria-describedby={error ? "dash-range-error" : undefined} onChange={(e) => onChange({ ...filters, from: e.target.value })} />
        </Field>
        <Field label="au" htmlFor="dash-to">
          <Input id="dash-to" type="date" value={filters.to} min={filters.from || undefined} aria-invalid={!!error}
            aria-describedby={error ? "dash-range-error" : undefined} onChange={(e) => onChange({ ...filters, to: e.target.value })} />
        </Field>
        <button type="button" onClick={onReset} disabled={!active} aria-label="Réinitialiser les filtres" title="Réinitialiser les filtres"
          className="flex size-11 items-center justify-center justify-self-start rounded-lg border border-line bg-white text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink disabled:opacity-40">
          <RotateCcw className="size-4" />
        </button>
      </div>
      {error ? (
        <p id="dash-range-error" role="alert" className="mt-2 text-xs font-medium text-danger">
          {error} Le filtre de dates n&apos;est pas appliqué.
        </p>
      ) : null}
      <p className="mt-3 flex items-start gap-2 text-xs text-ink-muted">
        <Info className="mt-px size-3.5 shrink-0" aria-hidden />
        Année : graphiques mensuels · Période : cartes du bilan. Les dates Du / au filtrent les observations et inspections.
      </p>
    </section>
  );
}
