/**
 * Persistance des bilans mensuels (modèle partagé, v1.3.0). Ces fonctions seront réutilisées
 * par le futur module « Bilan mensuel » ; le tableau de bord ne fait que les lire.
 */
import { change, commit } from "@/lib/storage/collection";
import { StorageWriteError } from "@/lib/storage/kv";
import { normalizeSiteRef } from "@/lib/sites/site-ref";
import { assertSiteAssignable } from "@/lib/sites/site-store";
import { monthlyReportsCollection } from "@/lib/stores";
import { randomId } from "@/lib/utils";
import { MONTHLY_REPORT_FIELDS, type MonthlyReport, type MonthlyReportField } from "@/types/monthly-report";
import type { Site } from "@/types/observation";

export type MonthlyReportInput = Pick<MonthlyReport, "siteId" | "year" | "month" | MonthlyReportField>;

/** Clé d'unicité : un bilan par chantier, année et mois. */
export function monthlyReportKey(siteId: string, year: number, month: number): string {
  return `${siteId}::${year}-${String(month).padStart(2, "0")}`;
}

export function findMonthlyReport(list: MonthlyReport[], siteRef: Site, year: number, month: number): MonthlyReport | undefined {
  const siteId = normalizeSiteRef(siteRef);
  return list.find((r) => r.siteId === siteId && r.year === year && r.month === month);
}

/** Messages d'erreur par champ (valeurs positives ; nombres entiers sauf heures et effectif). */
export function validateMonthlyReport(input: MonthlyReportInput): string[] {
  const errors: string[] = [];
  if (!normalizeSiteRef(input.siteId)) errors.push("Chantier inconnu.");
  if (!Number.isInteger(input.year) || input.year < 2000 || input.year > 2100) errors.push("Année invalide.");
  if (!Number.isInteger(input.month) || input.month < 1 || input.month > 12) errors.push("Mois invalide.");
  for (const field of MONTHLY_REPORT_FIELDS) {
    const v = input[field];
    if (v === null) continue;
    if (!Number.isFinite(v) || v < 0) errors.push(`${field} : valeur positive attendue.`);
    else if (field !== "workedHours" && field !== "averageWorkforce" && !Number.isInteger(v)) errors.push(`${field} : nombre entier attendu.`);
  }
  return errors;
}

/** Crée ou remplace le bilan du couple chantier / mois (identifiant et date de création conservés). */
export function saveMonthlyReport(input: MonthlyReportInput): MonthlyReport {
  const errors = validateMonthlyReport(input);
  if (errors.length) throw new StorageWriteError(errors[0]);
  const list = monthlyReportsCollection.items();
  const siteId = normalizeSiteRef(input.siteId)!;
  // Un bilan existant peut être corrigé même si le chantier est devenu inactif.
  const previous = findMonthlyReport(list, siteId, input.year, input.month);
  input = { ...input, siteId: assertSiteAssignable(siteId, previous?.siteId) };
  const existing = findMonthlyReport(list, input.siteId, input.year, input.month);
  const now = new Date().toISOString();
  const report: MonthlyReport = {
    ...input,
    id: existing?.id ?? `mr-${randomId()}`,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  const others = list.filter((r) => monthlyReportKey(r.siteId, r.year, r.month) !== monthlyReportKey(input.siteId, input.year, input.month));
  commit([change(monthlyReportsCollection, [...others, report])]);
  return report;
}

export function deleteMonthlyReport(id: string) {
  commit([change(monthlyReportsCollection, monthlyReportsCollection.items().filter((r) => r.id !== id))]);
}
