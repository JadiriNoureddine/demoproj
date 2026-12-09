/**
 * Indicateurs d'inspection (v1.3.0).
 *
 * - Échéances réalisées = échéances enregistrées réalisées / échéances enregistrées de la
 *   période (échéances annulées exclues, échéances futures non réalisées exclues). Chaque
 *   échéance compte une seule fois ; une inspection hors planning n'est pas comptée.
 *   Sans échéance enregistrée : N/D (aucun historique n'est reconstitué).
 * - Contrôles conformes = conformes / (conformes + non conformes), d'après les résultats
 *   enregistrés des inspections ; « Non applicable » est exclu. La clôture ultérieure d'une
 *   anomalie ne modifie pas ce résultat historique.
 */
import { inDateRange, type DashboardFilters } from "@/lib/dashboard/filters";
import type { Inspection, InspectionOccurrence } from "@/types/equipment";
import type { Site } from "@/types/observation";

export interface CompletionKpi {
  completed: number;
  due: number;
  /** Pourcentage, `null` sans échéance enregistrée. */
  rate: number | null;
}

export interface ConformityKpi {
  conforming: number;
  nonConforming: number;
  notApplicable: number;
  rate: number | null;
}

function countsInDenominator(o: InspectionOccurrence, today: string): boolean {
  if (o.status === "annulee") return false;
  return o.status === "realisee" || o.dueDate <= today;
}

export function completionKpi(occurrences: InspectionOccurrence[], filters: DashboardFilters, today: string): CompletionKpi {
  const seen = new Set<string>();
  let due = 0;
  let completed = 0;
  for (const o of occurrences) {
    if (seen.has(o.id)) continue;
    seen.add(o.id);
    if (filters.site && o.site !== filters.site) continue;
    if (!inDateRange(o.dueDate, filters.from, filters.to)) continue;
    if (!countsInDenominator(o, today)) continue;
    due += 1;
    if (o.status === "realisee" && o.inspectionId) completed += 1;
  }
  return { completed, due, rate: due > 0 ? (completed / due) * 100 : null };
}

export function conformityKpi(inspections: Inspection[]): ConformityKpi {
  let conforming = 0;
  let nonConforming = 0;
  let notApplicable = 0;
  for (const i of inspections) {
    for (const r of i.results) {
      if (r.result === "conforme") conforming += 1;
      else if (r.result === "non_conforme") nonConforming += 1;
      else notApplicable += 1;
    }
  }
  const counted = conforming + nonConforming;
  return { conforming, nonConforming, notApplicable, rate: counted > 0 ? (conforming / counted) * 100 : null };
}

export interface InspectionMonthPoint {
  month: number;
  /** `null` : pas d'historique d'échéances pour ce mois (affiché comme une absence, pas un zéro). */
  scheduled: number | null;
  scheduledDone: number | null;
  /** Inspections enregistrées dans le mois (planifiées ou non) ; `null` pour un mois futur. */
  performed: number | null;
  conformityRate: number | null;
}

/**
 * Série mensuelle d'une année. L'historique des échéances commence au plus ancien mois
 * enregistré (échéance ou date d'enregistrement) : les mois antérieurs restent vides.
 */
export function inspectionMonthlySeries(
  occurrences: InspectionOccurrence[],
  inspections: Inspection[],
  /** `null` : tous les chantiers, archivés compris (historique). */
  sites: Site[] | null,
  year: number,
  today: string,
): InspectionMonthPoint[] {
  const occ = occurrences.filter((o) => (!sites || sites.includes(o.site)) && o.status !== "annulee");
  const ins = inspections.filter((i) => !sites || sites.includes(i.equipment.site));
  const historyStart = occ.reduce<string | null>((min, o) => {
    const m = [o.dueDate.slice(0, 7), o.createdAt.slice(0, 7)].sort()[0];
    return min === null || m < min ? m : min;
  }, null);
  const currentMonth = today.slice(0, 7);
  return Array.from({ length: 12 }, (_, i) => {
    const month = i + 1;
    const key = `${year}-${String(month).padStart(2, "0")}`;
    const future = key > currentMonth;
    const inMonth = ins.filter((x) => x.inspectionDate.slice(0, 7) === key);
    const known = historyStart !== null && key >= historyStart;
    const monthOcc = occ.filter((o) => o.dueDate.slice(0, 7) === key && countsInDenominator(o, today));
    const conformity = future ? null : conformityKpi(inMonth).rate;
    return {
      month,
      scheduled: known && !future ? monthOcc.length : null,
      scheduledDone: known && !future ? monthOcc.filter((o) => o.status === "realisee").length : null,
      performed: future ? null : inMonth.length,
      conformityRate: conformity,
    };
  });
}
