import { KpiCard } from "@/components/dashboard/kpi-card";
import { formatMeasure } from "@/lib/dashboard/format";
import type { MonthAggregate } from "@/lib/dashboard/monthly";
import type { MonthlyReportField } from "@/types/monthly-report";

export function partialDetail(agg: MonthAggregate, field: MonthlyReportField, fallback?: string) {
  if (agg.values[field] === null) return "Non saisi dans le bilan";
  if (agg.partial[field]) return "Total partiel (chantier ou valeur manquant)";
  return fallback;
}

export function WorkforceSummary({ agg }: { agg: MonthAggregate }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <KpiCard label="Effectif moyen du mois" value={formatMeasure(agg.values.averageWorkforce, 1)} unit="personnes"
        missing={agg.values.averageWorkforce === null} detail={partialDetail(agg, "averageWorkforce", "Déclaré dans les bilans mensuels")} />
      <KpiCard label="Heures travaillées déclarées" value={formatMeasure(agg.values.workedHours)} unit="h"
        missing={agg.values.workedHours === null} detail={partialDetail(agg, "workedHours", "Somme des chantiers sélectionnés")} />
    </div>
  );
}
