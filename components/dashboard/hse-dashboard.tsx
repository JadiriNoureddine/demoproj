"use client";

import { useMemo, useState } from "react";
import { FlaskConical, Plus, TriangleAlert } from "lucide-react";
import { AccidentKpiGrid } from "@/components/dashboard/accident-kpi-grid";
import { CoverageNotice } from "@/components/dashboard/coverage-notice";
import { DashboardChartTabs } from "@/components/dashboard/dashboard-chart-tabs";
import { DashboardFilters } from "@/components/dashboard/dashboard-filters";
import { EquipmentDocumentSummary } from "@/components/dashboard/equipment-document-summary";
import { IndicatorDefinitions } from "@/components/dashboard/indicator-definitions";
import { InspectionAnomalyChart } from "@/components/dashboard/inspection-anomaly-chart";
import { InspectionAnomalyTable } from "@/components/dashboard/inspection-anomaly-table";
import { InspectionKpiCards } from "@/components/dashboard/inspection-kpi-cards";
import { MonthlyPeriodSelector } from "@/components/dashboard/monthly-period-selector";
import { ObservationSummaryCards } from "@/components/dashboard/observation-summary-cards";
import { WorkforceSummary } from "@/components/dashboard/workforce-summary";
import { ObservationDetailsDialog } from "@/components/observations/observation-details-dialog";
import { ObservationFormDialog } from "@/components/observations/observation-form-dialog";
import { Button } from "@/components/ui/button";
import { useInspectionOccurrences, useMonthlyReports } from "@/hooks/use-dashboard-data";
import { useEquipment, useEquipmentDocuments, useInspections } from "@/hooks/use-equipment-data";
import { useObservations } from "@/hooks/use-observations";
import { useSiteName, useSites } from "@/hooks/use-sites";
import { isSelectable } from "@/lib/sites/site-logic";
import { useToday } from "@/hooks/use-today";
import { formatDate } from "@/lib/dates";
import { documentSummary } from "@/lib/dashboard/documents";
import {
  EMPTY_DASHBOARD_FILTERS,
  effectiveFilters,
  filterDashboardInspections,
  filterDashboardObservations,
  selectedSites,
  type DashboardFilters as Filters,
} from "@/lib/dashboard/filters";
import { completionKpi, conformityKpi, inspectionMonthlySeries } from "@/lib/dashboard/inspections";
import { aggregateMonth, aggregateYear, defaultPeriod, monthLongLabel, parsePeriod, periodOptions, yearOptions } from "@/lib/dashboard/monthly";
import { domainSummary, inspectionAnomalies } from "@/lib/dashboard/observations";

function rangeLabel(f: Filters, siteName: (id: string) => string): string {
  const site = f.site ? siteName(f.site) : "Tous les chantiers";
  if (f.from && f.to) return `${site} · du ${formatDate(f.from)} au ${formatDate(f.to)}`;
  if (f.from) return `${site} · à partir du ${formatDate(f.from)}`;
  if (f.to) return `${site} · jusqu'au ${formatDate(f.to)}`;
  return `${site} · toutes dates`;
}

export function HseDashboard() {
  const { ready, observations, persistent } = useObservations();
  const equipment = useEquipment();
  const documents = useEquipmentDocuments();
  const inspections = useInspections();
  const occurrences = useInspectionOccurrences();
  const reports = useMonthlyReports();
  const today = useToday();

  const [filters, setFilters] = useState<Filters>(EMPTY_DASHBOARD_FILTERS);
  const [chosenPeriod, setChosenPeriod] = useState<string | null>(null);
  const [chosenYear, setChosenYear] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const applied = effectiveFilters(filters);
  const siteDirectory = useSites();
  const siteName = useSiteName();
  const activeSiteIds = useMemo(() => siteDirectory.items.filter(isSelectable).map((s) => s.id), [siteDirectory.items]);
  const sites = useMemo(() => selectedSites(applied.site, activeSiteIds), [applied.site, activeSiteIds]);
  const monthOptions = useMemo(() => ({ includeReportingSites: !applied.site }), [applied.site]);
  const loaded = ready && !!today && equipment.ready && reports.ready && siteDirectory.ready;

  const period = chosenPeriod ?? (today ? defaultPeriod(reports.items, sites, today) : "");
  const periods = useMemo(() => {
    if (!today) return [];
    const list = periodOptions(today);
    return period && !list.includes(period) ? [period, ...list] : list;
  }, [today, period]);
  const parsed = parsePeriod(period);
  const year = chosenYear ?? parsed?.year ?? Number(today.slice(0, 4));

  const monthAgg = useMemo(() => (parsed ? aggregateMonth(reports.items, sites, parsed.year, parsed.month, monthOptions) : null), [reports.items, sites, parsed?.year, parsed?.month, monthOptions]); // eslint-disable-line react-hooks/exhaustive-deps
  const yearAgg = useMemo(() => aggregateYear(reports.items, sites, year, monthOptions), [reports.items, sites, year, monthOptions]);
  const filteredObs = useMemo(() => filterDashboardObservations(observations, applied), [observations, applied.site, applied.from, applied.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const filteredIns = useMemo(() => filterDashboardInspections(inspections.items, applied), [inspections.items, applied.site, applied.from, applied.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const completion = useMemo(() => completionKpi(occurrences.items, applied, today), [occurrences.items, applied.site, applied.from, applied.to, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const conformity = useMemo(() => conformityKpi(filteredIns), [filteredIns]);
  const inspectionSeries = useMemo(
    () => (today ? inspectionMonthlySeries(occurrences.items, inspections.items, applied.site ? [applied.site] : null, year, today) : []),
    [occurrences.items, inspections.items, applied.site, year, today],
  );
  const docs = useMemo(() => documentSummary(equipment.items, documents.items, applied.site, today), [equipment.items, documents.items, applied.site, today]);
  const domains = useMemo(() => domainSummary(filteredObs), [filteredObs]);
  const anomalies = useMemo(() => inspectionAnomalies(filteredObs, equipment.items), [filteredObs, equipment.items]);
  const selected = selectedId ? (observations.find((o) => o.id === selectedId) ?? null) : null;

  return (
    <div>
      <p className="text-[11px] font-bold tracking-[0.18em] text-ink-muted">GMC · SANTÉ, SÉCURITÉ &amp; ENVIRONNEMENT</p>
      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-[34px]">Indicateurs clés HSE</h1>
          <p className="mt-1.5 text-ink-muted">Le terrain remonte. Votre équipe agit.</p>
        </div>
        <Button size="lg" onClick={() => setCreating(true)} className="w-full sm:w-auto">
          <Plus className="size-5" /> Nouvelle observation
        </Button>
      </div>

      {ready && !persistent ? (
        <div role="status" className="mt-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          Le stockage local de ce navigateur est indisponible : les indicateurs reflètent les données de la session en cours.
        </div>
      ) : null}

      <div className="mt-6">
        <DashboardFilters
          filters={filters}
          onChange={(f) => {
            if (f.site !== filters.site) setChosenPeriod(null);
            setFilters(f);
          }}
          onReset={() => {
            setFilters(EMPTY_DASHBOARD_FILTERS);
            setChosenPeriod(null);
            setChosenYear(null);
          }}
        />
      </div>

      {!loaded || !monthAgg ? (
        <div className="mt-6 space-y-4" aria-busy="true" aria-label="Chargement des indicateurs">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="h-40 animate-pulse rounded-xl bg-white" />
          ))}
        </div>
      ) : (
        <>
          <section aria-labelledby="dash-wf-title" className="mt-6 rounded-xl border border-line bg-white p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 id="dash-wf-title" className="text-lg font-bold">Effectif et heures travaillées</h2>
                <p className="text-[13px] text-ink-muted">
                  Bilans mensuels {applied.site ? "du chantier sélectionné" : "des chantiers sélectionnés"} · {monthLongLabel(monthAgg.year, monthAgg.month)}
                </p>
              </div>
              <MonthlyPeriodSelector
                year={year}
                years={yearOptions(reports.items, today).concat(yearOptions(reports.items, today).includes(year) ? [] : [year])}
                onYearChange={setChosenYear}
                period={period}
                periods={periods}
                onPeriodChange={setChosenPeriod}
              />
            </div>
            <div className="mt-4">
              <WorkforceSummary agg={monthAgg} />
            </div>
            <div className="mt-3">
              <CoverageNotice agg={monthAgg} />
            </div>
          </section>

          <section aria-labelledby="dash-acc-title" className="mt-6 rounded-xl bg-[#e7eff2] p-4 sm:p-5">
            <h2 id="dash-acc-title" className="text-lg font-bold">Accidents et incidents</h2>
            <p className="text-[13px] text-ink-muted">
              Événements déclarés, conséquences et taux de suivi · {monthLongLabel(monthAgg.year, monthAgg.month)}
            </p>
            <div className="mt-4">
              <AccidentKpiGrid agg={monthAgg} />
            </div>
          </section>

          <DashboardChartTabs year={year} months={yearAgg} inspections={inspectionSeries} />

          <InspectionKpiCards completion={completion} conformity={conformity} rangeLabel={rangeLabel(applied, siteName)} />

          <EquipmentDocumentSummary summary={docs} today={today} />

          <IndicatorDefinitions />

          <ObservationSummaryCards summary={domains} />

          <section aria-labelledby="dash-anom-title" className="mt-6">
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="dash-anom-title" className="text-lg font-bold">Anomalies détectées en inspection</h2>
              <span className="rounded-full bg-[#fce8e3] px-2.5 py-0.5 text-xs font-bold text-[#9c4937]">{anomalies.unresolved} à résoudre</span>
            </div>
            <p className="text-[13px] text-ink-muted">Le suivi et la clôture se mettent à jour depuis l&apos;observation liée.</p>
            <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <InspectionAnomalyChart counts={anomalies.counts} awaitingValidation={anomalies.awaitingValidation} />
              <InspectionAnomalyTable rows={anomalies.rows} today={today} onOpen={setSelectedId} />
            </div>
          </section>
        </>
      )}

      <p className="mt-6 inline-flex items-center gap-1.5 text-xs text-ink-muted">
        <FlaskConical className="size-3.5" /> Version de démonstration · données fictives
      </p>

      <ObservationFormDialog open={creating} onOpenChange={setCreating} />
      <ObservationDetailsDialog observation={selected} onOpenChange={(open) => !open && setSelectedId(null)} />
    </div>
  );
}
