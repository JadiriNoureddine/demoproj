/**
 * Périmètre d'un rapport et indicateurs mensuels de la période.
 *
 * - Événements datés (bornes incluses) : observations (date du constat), inspections (date
 *   d'inspection), bilans mensuels (mois du bilan). Les filtres sont ceux du tableau de bord.
 * - Bilans mensuels : seuls les mois calendaires entièrement compris dans la période sont
 *   retenus ; les mois partiels sont signalés et exclus (aucun prorata).
 * - Totaux de la période : somme des mois complets ; une valeur manquante pour un mois rend le
 *   total indisponible (jamais remplacée par zéro). L'effectif moyen de la période est la moyenne
 *   des effectifs mensuels. Les taux (TF, TG) sont recalculés sur les sommes, avec les formules
 *   du tableau de bord, et uniquement si tous les mois retenus sont complets.
 */
import { effectiveFilters, type DashboardFilters } from "@/lib/dashboard/filters";
import { aggregateMonth, frequencyRate, monthLongLabel, severityRate, type MonthAggregate } from "@/lib/dashboard/monthly";
import { MONTHLY_REPORT_FIELDS, type MonthlyReport, type MonthlyReportField } from "@/types/monthly-report";
import type { ReportConfiguration } from "@/types/report";
import type { SiteId } from "@/types/site";

/** Filtres du tableau de bord équivalents au périmètre du rapport. */
export function reportScope(config: Pick<ReportConfiguration, "siteId" | "startDate" | "endDate">): DashboardFilters {
  return effectiveFilters({ site: config.siteId ?? "", from: config.startDate, to: config.endDate });
}

export interface YearMonth {
  year: number;
  month: number;
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** Mois touchés par la période : complets (entièrement inclus) ou partiels. */
export function monthsInPeriod(start: string, end: string): { complete: YearMonth[]; partial: YearMonth[] } {
  const complete: YearMonth[] = [];
  const partial: YearMonth[] = [];
  if (!start || !end || start > end) return { complete, partial };
  let year = Number(start.slice(0, 4));
  let month = Number(start.slice(5, 7));
  const endKey = end.slice(0, 7);
  // Garde-fou : 20 ans au plus.
  for (let i = 0; i < 240; i++) {
    const key = `${year}-${String(month).padStart(2, "0")}`;
    if (key > endKey) break;
    const first = iso(year, month, 1);
    const last = iso(year, month, lastDayOfMonth(year, month));
    (start <= first && end >= last ? complete : partial).push({ year, month });
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return { complete, partial };
}

export function monthLabel(m: YearMonth): string {
  return monthLongLabel(m.year, m.month);
}

export type PeriodTotals = Record<MonthlyReportField, number | null>;

export interface PeriodMonthly {
  months: MonthAggregate[];
  partialMonths: YearMonth[];
  /** Totaux sur les mois complets (`averageWorkforce` : moyenne mensuelle). `null` = indisponible. */
  totals: PeriodTotals;
  /** Tous les bilans attendus des mois retenus existent et sont entièrement renseignés. */
  isComplete: boolean;
  /** Mois retenus mais incomplets (bilan absent ou champ non renseigné). */
  incompleteMonths: YearMonth[];
  frequencyRate: number | null;
  severityRate: number | null;
}

/**
 * Chantiers attendus : le chantier choisi, sinon les chantiers actifs (plus, comme au tableau de
 * bord, ceux qui ont déposé un bilan pour le mois considéré).
 */
export function periodMonthly(
  reports: MonthlyReport[],
  siteId: SiteId | null,
  activeSiteIds: SiteId[],
  start: string,
  end: string,
): PeriodMonthly {
  const { complete, partial } = monthsInPeriod(start, end);
  const expected = siteId ? [siteId] : activeSiteIds;
  const months = complete.map((m) => aggregateMonth(reports, expected, m.year, m.month, { includeReportingSites: !siteId }));
  const totals = Object.fromEntries(
    MONTHLY_REPORT_FIELDS.map((f) => {
      if (!months.length || months.some((m) => m.complete[f] === null)) return [f, null];
      const sum = months.reduce((acc, m) => acc + (m.complete[f] as number), 0);
      return [f, f === "averageWorkforce" ? sum / months.length : sum];
    }),
  ) as PeriodTotals;
  const isComplete = months.length > 0 && months.every((m) => m.isComplete);
  return {
    months,
    partialMonths: partial,
    totals,
    isComplete,
    incompleteMonths: months.filter((m) => !m.isComplete).map((m) => ({ year: m.year, month: m.month })),
    frequencyRate: isComplete ? frequencyRate(totals.nonFatalLostTimeAccidents, totals.fatalAccidents, totals.workedHours) : null,
    severityRate: isComplete ? severityRate(totals.lostDays, totals.workedHours) : null,
  };
}

/** Référence lisible et unique sur l'appareil : RAP-AAAAMMJJ-HHMMSS (suffixe en cas de collision). */
export function makeReportReference(now: Date, taken: ReadonlySet<string>): string {
  const p = (n: number) => String(n).padStart(2, "0");
  const base = `RAP-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}`;
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}
