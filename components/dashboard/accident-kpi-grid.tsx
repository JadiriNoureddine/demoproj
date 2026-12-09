import { KpiCard } from "@/components/dashboard/kpi-card";
import { partialDetail } from "@/components/dashboard/workforce-summary";
import { formatMeasure, formatRate } from "@/lib/dashboard/format";
import type { MonthAggregate } from "@/lib/dashboard/monthly";
import type { MonthlyReportField } from "@/types/monthly-report";

function rateReason(agg: MonthAggregate): string {
  if (!agg.isComplete) return "N/D : période incomplète";
  return "N/D : aucune heure travaillée déclarée";
}

export function AccidentKpiGrid({ agg }: { agg: MonthAggregate }) {
  const count = (label: string, field: MonthlyReportField, unit?: string) => (
    <KpiCard key={field} label={label} value={formatMeasure(agg.values[field])} unit={unit} missing={agg.values[field] === null}
      detail={partialDetail(agg, field)} className="border-white/70" />
  );
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {count("Incidents", "incidents")}
      {count("Accidents sans arrêt", "accidentsWithoutLostTime")}
      {count("Avec arrêt non mortels", "nonFatalLostTimeAccidents")}
      {count("Accidents mortels", "fatalAccidents")}
      {count("Journées perdues", "lostDays", "j")}
      <KpiCard label="Fréquence interne" value={formatRate(agg.frequencyRate)} missing={agg.frequencyRate === null} accent="#087d7d"
        detail={agg.frequencyRate === null ? rateReason(agg) : "Par million d'heures"} className="border-white/70" />
      <KpiCard label="Gravité" value={formatRate(agg.severityRate)} missing={agg.severityRate === null} accent="#31596c"
        detail={agg.severityRate === null ? rateReason(agg) : "Jours perdus / 1 000 heures"} className="border-white/70" />
    </div>
  );
}
