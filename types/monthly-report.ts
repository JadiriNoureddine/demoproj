import type { Site } from "@/types/observation";

/**
 * Bilan mensuel d'un chantier (modèle partagé, réutilisable par le futur module « Bilan mensuel »).
 * Un seul bilan par couple chantier / année / mois. Une valeur `null` signifie « non renseignée » :
 * elle n'est jamais interprétée comme zéro.
 */
export interface MonthlyReport {
  id: string;
  siteId: Site;
  year: number;
  /** Mois de 1 (janvier) à 12 (décembre). */
  month: number;
  averageWorkforce: number | null;
  workedHours: number | null;
  incidents: number | null;
  accidentsWithoutLostTime: number | null;
  nonFatalLostTimeAccidents: number | null;
  fatalAccidents: number | null;
  lostDays: number | null;
  createdAt: string;
  updatedAt: string;
}

/** Champs numériques d'un bilan mensuel. */
export const MONTHLY_REPORT_FIELDS = [
  "averageWorkforce",
  "workedHours",
  "incidents",
  "accidentsWithoutLostTime",
  "nonFatalLostTimeAccidents",
  "fatalAccidents",
  "lostDays",
] as const;

export type MonthlyReportField = (typeof MONTHLY_REPORT_FIELDS)[number];
