/**
 * Configuration d'un rapport : valeurs par défaut, sections compatibles et validation.
 */
import {
  COMPATIBLE_SECTIONS,
  DEFAULT_REPORT_AUTHOR,
  DEFAULT_SECTIONS,
  NON_SUBSTANTIVE_SECTIONS,
  REPORT_TYPE_LABELS,
} from "@/data/report-config";
import { validateDateRange } from "@/lib/dashboard/filters";
import { isIsoDate } from "@/lib/dates";
import { REPORT_SECTIONS, type ReportConfiguration, type ReportSectionId, type ReportType } from "@/types/report";

/** Période par défaut : du 1er du mois courant à aujourd'hui. */
export function defaultReportPeriod(today: string): { startDate: string; endDate: string } {
  return { startDate: `${today.slice(0, 7)}-01`, endDate: today };
}

export function defaultConfiguration(today: string, reportType: ReportType = "global"): ReportConfiguration {
  return {
    reportType,
    title: "",
    siteId: null,
    ...defaultReportPeriod(today),
    preparedBy: DEFAULT_REPORT_AUTHOR,
    selectedSections: [...DEFAULT_SECTIONS[reportType]],
    includePhotos: false,
  };
}

/** Changement de type : sections par défaut du nouveau type, le reste de la saisie est conservé. */
export function withReportType(config: ReportConfiguration, reportType: ReportType): ReportConfiguration {
  return { ...config, reportType, selectedSections: [...DEFAULT_SECTIONS[reportType]], includePhotos: false };
}

export function isSectionCompatible(type: ReportType, section: ReportSectionId): boolean {
  return COMPATIBLE_SECTIONS[type].includes(section);
}

/** Coche ou décoche une section compatible ; l'ordre canonique est conservé. */
export function toggleSection(config: ReportConfiguration, section: ReportSectionId, checked: boolean): ReportConfiguration {
  if (!isSectionCompatible(config.reportType, section)) return config;
  const set = new Set(config.selectedSections);
  if (checked) set.add(section);
  else set.delete(section);
  const selectedSections = REPORT_SECTIONS.filter((s) => set.has(s));
  return { ...config, selectedSections, includePhotos: selectedSections.includes("photos") };
}

/** Sections effectivement générées : compatibles avec le type, dans l'ordre canonique. */
export function effectiveSections(config: ReportConfiguration): ReportSectionId[] {
  return REPORT_SECTIONS.filter((s) => config.selectedSections.includes(s) && isSectionCompatible(config.reportType, s));
}

export type ReportConfigErrors = Partial<Record<"period" | "sections" | "preparedBy" | "title", string>>;

export function validateConfiguration(config: ReportConfiguration): ReportConfigErrors {
  const errors: ReportConfigErrors = {};
  if (!config.startDate || !config.endDate) errors.period = "Indiquez une date de début et une date de fin.";
  else if (!isIsoDate(config.startDate) || !isIsoDate(config.endDate)) errors.period = "Dates invalides.";
  else {
    const range = validateDateRange(config.startDate, config.endDate);
    if (range) errors.period = range;
  }
  const sections = effectiveSections(config);
  if (!sections.some((s) => !NON_SUBSTANTIVE_SECTIONS.includes(s))) {
    errors.sections = "Sélectionnez au moins une section de contenu (la page de garde et les photos ne suffisent pas).";
  }
  if (!config.preparedBy.trim()) errors.preparedBy = "Indiquez l'auteur du rapport.";
  if (config.preparedBy.length > 120) errors.preparedBy = "120 caractères au maximum.";
  if (config.title.length > 160) errors.title = "160 caractères au maximum.";
  return errors;
}

/** Titre affiché : titre personnalisé (nettoyé) ou titre du type. */
export function reportTitle(config: ReportConfiguration): string {
  return config.title.replace(/\s+/g, " ").trim() || REPORT_TYPE_LABELS[config.reportType];
}
