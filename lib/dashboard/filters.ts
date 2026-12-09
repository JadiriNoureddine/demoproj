/**
 * Filtres du tableau de bord (v1.3.0) : chantier et plage de dates calendaires inclusive.
 * Ils s'appliquent aux observations (date du constat) et aux inspections réalisées
 * (date d'inspection) ; les statuts de documents sont toujours ceux du jour.
 */
import { isIsoDate } from "@/lib/dates";
import type { Inspection } from "@/types/equipment";
import type { IsoDate, Observation, Site } from "@/types/observation";

export interface DashboardFilters {
  site: Site | "";
  from: IsoDate | "";
  to: IsoDate | "";
}

export const EMPTY_DASHBOARD_FILTERS: DashboardFilters = { site: "", from: "", to: "" };

/** Message d'erreur si la plage de dates est invalide, sinon `null`. */
export function validateDateRange(from: string, to: string): string | null {
  if (from && !isIsoDate(from)) return "Date de début invalide.";
  if (to && !isIsoDate(to)) return "Date de fin invalide.";
  if (from && to && from > to) return "La date de début doit précéder ou être égale à la date de fin.";
  return null;
}

/** Filtres effectivement appliqués : une plage invalide n'est pas appliquée. */
export function effectiveFilters(filters: DashboardFilters): DashboardFilters {
  return validateDateRange(filters.from, filters.to) ? { ...filters, from: "", to: "" } : filters;
}

/** Comparaison de dates calendaires « AAAA-MM-JJ », bornes incluses. */
export function inDateRange(date: IsoDate, from: string, to: string): boolean {
  if (from && date < from) return false;
  if (to && date > to) return false;
  return true;
}

/**
 * Chantiers attendus dans les bilans : le chantier filtré, sinon les chantiers actifs de
 * l'annuaire central (un chantier inactif ou archivé ne rend pas une période incomplète ; ses
 * bilans existants restent comptés, voir `aggregateMonth`).
 */
export function selectedSites(site: Site | "", activeSiteIds: readonly Site[]): Site[] {
  return site ? [site] : [...activeSiteIds];
}

export function filterDashboardObservations(list: Observation[], filters: DashboardFilters): Observation[] {
  return list.filter((o) => (!filters.site || o.site === filters.site) && inDateRange(o.date, filters.from, filters.to));
}

/** Le chantier d'une inspection est celui enregistré au moment de l'inspection. */
export function filterDashboardInspections(list: Inspection[], filters: DashboardFilters): Inspection[] {
  return list.filter(
    (i) => (!filters.site || i.equipment.site === filters.site) && inDateRange(i.inspectionDate, filters.from, filters.to),
  );
}
