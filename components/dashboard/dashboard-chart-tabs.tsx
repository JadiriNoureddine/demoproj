"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { ChartCard, type ValueTable } from "@/components/dashboard/chart-card";
import { MonthlyBarChart, MonthlyLineChart, type ChartRow, type Series } from "@/components/dashboard/monthly-charts";
import type { InspectionMonthPoint } from "@/lib/dashboard/inspections";
import { monthLongLabel, monthShortLabel, type MonthAggregate } from "@/lib/dashboard/monthly";
import { formatMeasure, formatPercent, formatRate } from "@/lib/dashboard/format";
import { cn } from "@/lib/utils";
import type { MonthlyReportField } from "@/types/monthly-report";

export const CHART_COLORS = ["#ae6838", "#73979f", "#344550", "#c39b45"] as const;
const LOST_DAYS = "#bb8b2c";
const TF_COLOR = "#087d7d";
const TG_COLOR = "#31596c";

const TABS = [
  { id: "accidents", label: "Accidents" },
  { id: "effectifs", label: "Effectifs et heures" },
  { id: "inspections", label: "Inspections" },
] as const;
type TabId = (typeof TABS)[number]["id"];

/** Valeur d'un mois dans un tableau : partielle, absente ou complète. */
function measureCell(agg: MonthAggregate, field: MonthlyReportField, digits = 0): string {
  const v = agg.values[field];
  if (v === null) return "À renseigner";
  return agg.partial[field] ? `${formatMeasure(v, digits)} (partiel)` : formatMeasure(v, digits);
}

function fieldRows(year: number, months: MonthAggregate[], fields: Series[]): { data: ChartRow[]; table: ValueTable; empty: boolean } {
  const data = months.map((m) => {
    const row: ChartRow = { label: monthShortLabel(m.month) };
    for (const s of fields) row[s.key] = m.complete[s.key as MonthlyReportField];
    return row;
  });
  const table: ValueTable = {
    columns: ["Mois", ...fields.map((s) => s.name)],
    rows: months.map((m) => [monthLongLabel(year, m.month), ...fields.map((s) => measureCell(m, s.key as MonthlyReportField))]),
  };
  const empty = data.every((r) => fields.every((s) => r[s.key] === null));
  return { data, table, empty };
}

const PARTIAL_NOTE = "Un mois incomplet (bilan ou valeur manquant pour un chantier) n'est pas tracé ; son total partiel figure dans « Voir les valeurs ».";

export function DashboardChartTabs({ year, months, inspections }: { year: number; months: MonthAggregate[]; inspections: InspectionMonthPoint[] }) {
  const [tab, setTab] = useState<TabId>("accidents");
  const baseId = useId();

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    const index = TABS.findIndex((t) => t.id === tab);
    let next = index;
    if (e.key === "ArrowRight") next = (index + 1) % TABS.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + TABS.length) % TABS.length;
    else return;
    e.preventDefault();
    setTab(TABS[next].id);
    document.getElementById(`${baseId}-tab-${TABS[next].id}`)?.focus();
  }

  return (
    <section aria-labelledby={`${baseId}-title`} className="mt-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id={`${baseId}-title`} className="text-lg font-bold">Tendances mensuelles {year}</h2>
          <p className="text-[13px] text-ink-muted">Bilans mensuels et inspections des chantiers sélectionnés, par mois.</p>
        </div>
        <div role="tablist" aria-label="Graphiques" className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-surface-muted p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              id={`${baseId}-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls={`${baseId}-panel`}
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => setTab(t.id)}
              onKeyDown={onKeyDown}
              className={cn(
                "rounded-lg px-3.5 py-2 text-[13px] whitespace-nowrap transition-colors focus-visible:ring-[3px] focus-visible:ring-brand-teal/30 focus-visible:outline-none",
                tab === t.id ? "bg-white font-bold text-[#245e50] shadow-sm" : "font-medium text-ink-muted hover:text-ink",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div id={`${baseId}-panel`} role="tabpanel" aria-labelledby={`${baseId}-tab-${tab}`} className="mt-4 grid gap-4 lg:grid-cols-2">
        {tab === "accidents" ? <AccidentCharts year={year} months={months} /> : null}
        {tab === "effectifs" ? <WorkforceCharts year={year} months={months} /> : null}
        {tab === "inspections" ? <InspectionCharts year={year} points={inspections} /> : null}
      </div>
    </section>
  );
}

function AccidentCharts({ year, months }: { year: number; months: MonthAggregate[] }) {
  const events: Series[] = [
    { key: "nonFatalLostTimeAccidents", name: "Avec arrêt non mortels", color: CHART_COLORS[0] },
    { key: "incidents", name: "Incidents", color: CHART_COLORS[1] },
    { key: "fatalAccidents", name: "Mortels", color: CHART_COLORS[2] },
    { key: "accidentsWithoutLostTime", name: "Sans arrêt", color: CHART_COLORS[3] },
  ];
  const ev = fieldRows(year, months, events);
  const lost = fieldRows(year, months, [{ key: "lostDays", name: "Journées perdues", color: LOST_DAYS }]);
  const rateData = (key: "frequencyRate" | "severityRate") => months.map((m) => ({ label: monthShortLabel(m.month), [key]: m[key] }) as ChartRow);
  const rateTable = (key: "frequencyRate" | "severityRate", name: string): ValueTable => ({
    columns: ["Mois", name, "Couverture"],
    rows: months.map((m) => [
      monthLongLabel(year, m.month),
      formatRate(m[key]),
      m.isComplete ? "Complète" : `${m.reportsFound} / ${m.sitesExpected} bilans${m.reportsFound === m.sitesExpected && m.reportsFound > 0 ? ", valeurs manquantes" : ""}`,
    ]),
  });
  const tfEmpty = months.every((m) => m.frequencyRate === null);
  const tgEmpty = months.every((m) => m.severityRate === null);
  return (
    <>
      <ChartCard title="Accidents et incidents" description="Nombre d'événements déclarés par mois" empty={ev.empty} table={ev.table} note={PARTIAL_NOTE}>
        <MonthlyBarChart data={ev.data} series={events} unit="" yLabel="Événements" />
      </ChartCard>
      <ChartCard title="Journées perdues" description="Jours d'arrêt déclarés par mois" empty={lost.empty} table={lost.table}>
        <MonthlyBarChart data={lost.data} series={[{ key: "lostDays", name: "Journées perdues", color: LOST_DAYS }]} unit="j" yLabel="Jours" />
      </ChartCard>
      <ChartCard title="Taux de fréquence interne" description="Accidents avec arrêt (mortels inclus) par million d'heures travaillées" empty={tfEmpty}
        emptyText="Aucun mois complet : le taux n'est calculé que pour une période complète avec des heures > 0." table={rateTable("frequencyRate", "TF interne")}>
        <MonthlyLineChart data={rateData("frequencyRate")} series={[{ key: "frequencyRate", name: "TF interne", color: TF_COLOR }]} unit="" yLabel="Par million d'heures" />
      </ChartCard>
      <ChartCard title="Taux de gravité" description="Journées perdues pour 1 000 heures travaillées" empty={tgEmpty}
        emptyText="Aucun mois complet : le taux n'est calculé que pour une période complète avec des heures > 0." table={rateTable("severityRate", "TG")}>
        <MonthlyLineChart data={rateData("severityRate")} series={[{ key: "severityRate", name: "TG", color: TG_COLOR }]} unit="" yLabel="Jours / 1 000 h" />
      </ChartCard>
    </>
  );
}

function WorkforceCharts({ year, months }: { year: number; months: MonthAggregate[] }) {
  const wf = fieldRows(year, months, [{ key: "averageWorkforce", name: "Effectif moyen", color: CHART_COLORS[2] }]);
  const hours = fieldRows(year, months, [{ key: "workedHours", name: "Heures travaillées", color: CHART_COLORS[1] }]);
  return (
    <>
      <ChartCard title="Évolution de l'effectif moyen" description="Effectif moyen déclaré dans les bilans mensuels (personnes)" empty={wf.empty} table={wf.table} note={PARTIAL_NOTE}>
        <MonthlyLineChart data={wf.data} series={[{ key: "averageWorkforce", name: "Effectif moyen", color: CHART_COLORS[2] }]} unit="pers." yLabel="Personnes" digits={1} />
      </ChartCard>
      <ChartCard title="Heures travaillées déclarées" description="Total des heures travaillées par mois" empty={hours.empty} table={hours.table}>
        <MonthlyBarChart data={hours.data} series={[{ key: "workedHours", name: "Heures travaillées", color: CHART_COLORS[1] }]} unit="h" yLabel="Heures" />
      </ChartCard>
    </>
  );
}

function InspectionCharts({ year, points }: { year: number; points: InspectionMonthPoint[] }) {
  const series: Series[] = [
    { key: "scheduled", name: "Échéances prévues", color: CHART_COLORS[2] },
    { key: "scheduledDone", name: "Échéances réalisées", color: CHART_COLORS[1] },
    { key: "performed", name: "Inspections enregistrées", color: CHART_COLORS[0] },
  ];
  const data = points.map((p) => ({ label: monthShortLabel(p.month), scheduled: p.scheduled, scheduledDone: p.scheduledDone, performed: p.performed }) as ChartRow);
  const count = (v: number | null) => (v === null ? "—" : String(v));
  const table: ValueTable = {
    columns: ["Mois", ...series.map((s) => s.name)],
    rows: points.map((p) => [monthLongLabel(year, p.month), count(p.scheduled), count(p.scheduledDone), count(p.performed)]),
  };
  const empty = points.every((p) => !p.scheduled && !p.performed);
  const conformity = points.map((p) => ({ label: monthShortLabel(p.month), conformityRate: p.conformityRate }) as ChartRow);
  return (
    <>
      <ChartCard title="Inspections prévues et réalisées" description="Échéances enregistrées échues ou réalisées, et inspections du mois" empty={empty} table={table}
        note="« — » : aucun historique d'échéances pour ce mois (les échéances antérieures à la v1.3.0 ne sont pas reconstituées).">
        <MonthlyBarChart data={data} series={series} unit="" yLabel="Nombre" />
      </ChartCard>
      <ChartCard title="Taux de conformité des contrôles" description="Contrôles conformes / (conformes + non conformes), « Non applicable » exclu (%)"
        empty={points.every((p) => p.conformityRate === null)} emptyText="Aucune inspection enregistrée pour cette année."
        table={{ columns: ["Mois", "Taux de conformité"], rows: points.map((p) => [monthLongLabel(year, p.month), formatPercent(p.conformityRate, 1)]) }}>
        <MonthlyLineChart data={conformity} series={[{ key: "conformityRate", name: "Taux de conformité", color: TF_COLOR }]} unit="%" yLabel="%" digits={1} domain={[0, 100]} />
      </ChartCard>
    </>
  );
}
