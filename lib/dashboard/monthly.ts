/**
 * Agrégation des bilans mensuels et taux d'accidents (v1.3.0).
 *
 * Règles :
 * - une valeur absente n'est jamais remplacée par zéro ; un zéro saisi est une vraie valeur ;
 * - plusieurs chantiers : les numérateurs et dénominateurs sont additionnés (jamais de moyenne
 *   de taux) ; un total auquel il manque un chantier ou un champ est signalé « partiel » ;
 * - les taux ne sont calculés que si la période est complète et les heures > 0.
 *
 * Conventions de démonstration (à valider par l'entreprise) :
 * - TF interne = (accidents avec arrêt non mortels + mortels) × 1 000 000 / heures travaillées ;
 * - TG = journées perdues × 1 000 / heures travaillées.
 */
import { MONTHLY_REPORT_FIELDS, type MonthlyReport, type MonthlyReportField } from "@/types/monthly-report";
import type { Site } from "@/types/observation";

export type FieldValues = Record<MonthlyReportField, number | null>;
export type FieldFlags = Record<MonthlyReportField, boolean>;

export interface MonthAggregate {
  year: number;
  month: number;
  /** Somme des valeurs renseignées, `null` si aucune ne l'est. */
  values: FieldValues;
  /** Vrai si la somme ne couvre pas tous les chantiers sélectionnés. */
  partial: FieldFlags;
  /** Valeur exploitable : renseignée pour tous les chantiers, sinon `null` (jamais tracée à zéro). */
  complete: FieldValues;
  reportsFound: number;
  sitesExpected: number;
  /** Tous les bilans des chantiers sélectionnés existent et tous leurs champs sont renseignés. */
  isComplete: boolean;
  frequencyRate: number | null;
  severityRate: number | null;
}

/** Taux de fréquence interne ; `null` si une donnée manque ou si les heures sont nulles. */
export function frequencyRate(
  nonFatalLostTimeAccidents: number | null,
  fatalAccidents: number | null,
  workedHours: number | null,
): number | null {
  if (nonFatalLostTimeAccidents === null || fatalAccidents === null || workedHours === null || workedHours <= 0) return null;
  return ((nonFatalLostTimeAccidents + fatalAccidents) * 1_000_000) / workedHours;
}

/** Taux de gravité ; `null` si une donnée manque ou si les heures sont nulles. */
export function severityRate(lostDays: number | null, workedHours: number | null): number | null {
  if (lostDays === null || workedHours === null || workedHours <= 0) return null;
  return (lostDays * 1_000) / workedHours;
}

function fieldRecord<T>(fn: (field: MonthlyReportField) => T): Record<MonthlyReportField, T> {
  return Object.fromEntries(MONTHLY_REPORT_FIELDS.map((f) => [f, fn(f)])) as Record<MonthlyReportField, T>;
}

/**
 * `includeReportingSites` (vue « Tous les chantiers ») : un chantier non attendu (inactif ou
 * archivé) qui a déposé un bilan ce mois-là est ajouté aux chantiers attendus.
 */
export function aggregateMonth(
  reports: MonthlyReport[],
  expected: Site[],
  year: number,
  month: number,
  options: { includeReportingSites?: boolean } = {},
): MonthAggregate {
  const sites = options.includeReportingSites
    ? [...new Set([...expected, ...reports.filter((r) => r.year === year && r.month === month).map((r) => r.siteId)])]
    : expected;
  const found = sites
    .map((site) => reports.find((r) => r.siteId === site && r.year === year && r.month === month))
    .filter((r): r is MonthlyReport => r !== undefined);
  const allSites = found.length === sites.length && sites.length > 0;
  const values = fieldRecord((f) => {
    const known = found.map((r) => r[f]).filter((v): v is number => v !== null);
    return known.length ? known.reduce((a, b) => a + b, 0) : null;
  });
  const covered = fieldRecord((f) => allSites && found.every((r) => r[f] !== null));
  const partial = fieldRecord((f) => values[f] !== null && !covered[f]);
  const complete = fieldRecord((f) => (covered[f] ? values[f] : null));
  const isComplete = MONTHLY_REPORT_FIELDS.every((f) => covered[f]);
  return {
    year,
    month,
    values,
    partial,
    complete,
    reportsFound: found.length,
    sitesExpected: sites.length,
    isComplete,
    frequencyRate: isComplete ? frequencyRate(complete.nonFatalLostTimeAccidents, complete.fatalAccidents, complete.workedHours) : null,
    severityRate: isComplete ? severityRate(complete.lostDays, complete.workedHours) : null,
  };
}

/** Les 12 mois d'une année. */
export function aggregateYear(reports: MonthlyReport[], sites: Site[], year: number, options: { includeReportingSites?: boolean } = {}): MonthAggregate[] {
  return Array.from({ length: 12 }, (_, i) => aggregateMonth(reports, sites, year, i + 1, options));
}

const MONTHS_SHORT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const MONTHS_LONG = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

export function monthShortLabel(month: number): string {
  return MONTHS_SHORT[month - 1] ?? String(month);
}

export function monthLongLabel(year: number, month: number): string {
  const name = MONTHS_LONG[month - 1] ?? String(month);
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${year}`;
}

/** « 2026-10 » ↔ { year, month } */
export function periodKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function parsePeriod(value: string): { year: number; month: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(value);
  if (!m) return null;
  const month = Number(m[2]);
  return month >= 1 && month <= 12 ? { year: Number(m[1]), month } : null;
}

/** Périodes proposées : 24 mois jusqu'au mois courant, du plus récent au plus ancien. */
export function periodOptions(today: string, count = 24): string[] {
  const [y, m] = today.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const index = y * 12 + (m - 1) - i;
    return periodKey(Math.floor(index / 12), (index % 12) + 1);
  });
}

/** Période par défaut : le mois le plus récent ayant un bilan pour les chantiers choisis, sinon le mois précédent. */
export function defaultPeriod(reports: MonthlyReport[], sites: Site[], today: string): string {
  const current = today.slice(0, 7);
  const keys = reports.filter((r) => sites.includes(r.siteId)).map((r) => periodKey(r.year, r.month)).filter((k) => k <= current);
  if (keys.length) return keys.sort().at(-1)!;
  return periodOptions(today, 2)[1];
}

/** Années proposées : celles des bilans, plus l'année en cours, de la plus récente à la plus ancienne. */
export function yearOptions(reports: MonthlyReport[], today: string): number[] {
  const set = new Set<number>(reports.map((r) => r.year));
  set.add(Number(today.slice(0, 4)));
  return [...set].sort((a, b) => b - a);
}

/** Texte de couverture : « 2 / 3 bilans mensuels renseignés ». */
export function coverageText(agg: Pick<MonthAggregate, "reportsFound" | "sitesExpected">): string {
  return `${agg.reportsFound} / ${agg.sitesExpected} bilan${agg.sitesExpected > 1 ? "s" : ""} mensuel${agg.sitesExpected > 1 ? "s" : ""} renseigné${agg.reportsFound > 1 ? "s" : ""}`;
}
