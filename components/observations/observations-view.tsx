"use client";

import { useMemo, useState } from "react";
import { Database, FlaskConical, Inbox, Plus, SearchX, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { ObservationDetailsDialog } from "@/components/observations/observation-details-dialog";
import { ObservationFilters } from "@/components/observations/observation-filters";
import { ObservationFormDialog } from "@/components/observations/observation-form-dialog";
import { ObservationTable } from "@/components/observations/observation-table";
import { useObservations } from "@/hooks/use-observations";
import { useSiteName } from "@/hooks/use-sites";
import { useToday } from "@/hooks/use-today";
import { purgeFiles } from "@/lib/observation-actions";
import { downloadCsv, filterObservations, hasActiveFilters, observationsToCsv } from "@/lib/observation-utils";
import { resetDemoData } from "@/lib/observations-store";
import { pluralize } from "@/lib/utils";
import { EMPTY_FILTERS, type ObservationFilters as Filters } from "@/types/observation";

export function ObservationsView() {
  const { ready, observations, persistent } = useObservations();
  const today = useToday();
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [creating, setCreating] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const siteName = useSiteName();
  const filtered = useMemo(() => filterObservations(observations, filters, siteName), [observations, filters, siteName]);
  const selected = selectedId ? (observations.find((o) => o.id === selectedId) ?? null) : null;
  const filtering = hasActiveFilters(filters);

  const openCount = observations.filter((o) => o.type === "anomalie" && o.status !== "Clôturée").length;

  function exportCsv() {
    if (filtered.length === 0) {
      toast.error("Aucune observation à exporter", { description: "Modifiez les filtres pour obtenir des résultats." });
      return;
    }
    try {
      downloadCsv(observationsToCsv(filtered, siteName), `observations-gmc-${today || "export"}.csv`);
      toast.success("Export CSV généré", { description: pluralize(filtered.length, "observation exportée", "observations exportées") });
    } catch {
      toast.error("L'export CSV a échoué.");
    }
  }

  async function handleResetDemo() {
    try {
      const previous = resetDemoData();
      setFilters(EMPTY_FILTERS);
      await purgeFiles(previous);
      toast.success("Données de démonstration restaurées");
    } catch (error) {
      toast.error("Réinitialisation impossible", { description: error instanceof Error ? error.message : undefined });
    }
  }

  return (
    <div>
      <p className="text-[11px] font-bold tracking-[0.18em] text-ink-muted">GMC · SANTÉ, SÉCURITÉ &amp; ENVIRONNEMENT</p>
      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-[34px]">Observations</h1>
          <p className="mt-1.5 text-ink-muted">Le terrain remonte. Votre équipe agit.</p>
        </div>
        <Button size="lg" onClick={() => setCreating(true)} className="w-full sm:w-auto">
          <Plus className="size-5" /> Nouvelle observation
        </Button>
      </div>

      {ready && !persistent ? (
        <div role="status" className="mt-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          Le stockage local de ce navigateur est indisponible (navigation privée ou stockage désactivé). Les modifications
          ne seront pas conservées après le rechargement de la page.
        </div>
      ) : null}

      <div className="mt-6">
        <ObservationFilters
          filters={filters}
          onChange={setFilters}
          onReset={() => setFilters(EMPTY_FILTERS)}
          onExport={exportCsv}
          canReset={filtering}
        />
      </div>

      <div className="mt-4 mb-3 flex flex-wrap items-center justify-between gap-2 text-[13px] text-ink-muted">
        <p aria-live="polite">
          {ready ? (
            <>
              <strong className="text-ink">{pluralize(filtered.length, "observation", "observations")}</strong>
              {filtering ? ` sur ${observations.length}` : null}
            </>
          ) : (
            "Chargement des observations…"
          )}
        </p>
        {ready ? <p>{pluralize(openCount, "anomalie ouverte", "anomalies ouvertes")}</p> : null}
      </div>

      {!ready ? (
        <div className="space-y-2 rounded-xl border border-line bg-white p-4" aria-hidden>
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg bg-surface-muted" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-line bg-white px-6 py-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-surface-muted text-ink-muted">
            {observations.length === 0 ? <Inbox className="size-6" /> : <SearchX className="size-6" />}
          </span>
          <h2 className="mt-4 font-bold">
            {observations.length === 0 ? "Aucune observation enregistrée" : "Aucune observation ne correspond aux filtres"}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-ink-muted">
            {observations.length === 0
              ? "Créez la première observation pour commencer le suivi HSE de vos chantiers."
              : "Modifiez votre recherche ou réinitialisez les filtres pour afficher toutes les observations."}
          </p>
          <div className="mt-5">
            {observations.length === 0 ? (
              <Button onClick={() => setCreating(true)}>
                <Plus /> Nouvelle observation
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => setFilters(EMPTY_FILTERS)}>
                Réinitialiser les filtres
              </Button>
            )}
          </div>
        </div>
      ) : (
        <ObservationTable observations={filtered} today={today} onOpen={(o) => setSelectedId(o.id)} />
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
        <p className="inline-flex items-center gap-1.5">
          <FlaskConical className="size-3.5" /> Version de démonstration · données fictives
        </p>
        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          className="inline-flex items-center gap-1.5 rounded px-1 hover:text-ink hover:underline"
        >
          <Database className="size-3.5" /> Restaurer les données de démonstration
        </button>
      </div>

      <ObservationFormDialog
        open={creating}
        onOpenChange={setCreating}
        onSaved={(o) => {
          // Rend la nouvelle observation visible si les filtres la masquaient.
          if (filterObservations([o], filters).length === 0) setFilters(EMPTY_FILTERS);
        }}
      />
      <ObservationDetailsDialog observation={selected} onOpenChange={(open) => !open && setSelectedId(null)} />
      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Restaurer les données de démonstration ?"
        description="Les observations, matériels, documents, inspections et leurs fichiers joints de ce navigateur seront remplacés par les données d'exemple. Le personnel et ses justificatifs ne sont pas modifiés."
        confirmLabel="Restaurer"
        onConfirm={handleResetDemo}
      />
    </div>
  );
}
