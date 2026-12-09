/** Types de rapports, sections et compatibilités (v1.5.0). */
import type { ReportSectionId, ReportType } from "@/types/report";

export const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  global: "Rapport global HSE",
  observations: "Rapport des observations",
  inspections: "Rapport des inspections",
  equipment: "Rapport des équipements",
  personnel: "Rapport du personnel et des formations",
  anomalies: "Rapport des anomalies",
};

export const REPORT_TYPE_DESCRIPTIONS: Record<ReportType, string> = {
  global: "Synthèse complète : indicateurs, observations, inspections, équipements, personnel et bilans mensuels.",
  observations: "Anomalies, bonnes pratiques, répartitions et suivi des corrections.",
  inspections: "Inspections réalisées, points de contrôle et taux de conformité.",
  equipment: "Inventaire, documents, échéances et prochaines inspections des matériels.",
  personnel: "Effectifs actifs, formations, habilitations et échéances.",
  anomalies: "Actions correctives, responsables, échéances et retards.",
};

/** Ordre d'affichage des types (carte « Rapport global » en premier). */
export const REPORT_TYPE_ORDER: ReportType[] = ["global", "observations", "inspections", "equipment", "personnel", "anomalies"];

export const REPORT_SECTION_LABELS: Record<ReportSectionId, string> = {
  cover: "Page de garde",
  summary: "Résumé exécutif",
  kpi: "Indicateurs clés HSE",
  observations: "Observations et bonnes pratiques",
  inspections: "Inspections et conformité",
  equipment: "Documents des équipements",
  personnel: "Personnel et formations",
  anomalies: "Anomalies et actions correctives",
  photos: "Photos avant / après",
};

/** Sections proposées pour chaque type (les autres ne sont ni affichées ni générées). */
export const COMPATIBLE_SECTIONS: Record<ReportType, ReportSectionId[]> = {
  global: ["cover", "summary", "kpi", "observations", "inspections", "equipment", "personnel", "anomalies", "photos"],
  observations: ["cover", "summary", "kpi", "observations", "anomalies", "photos"],
  inspections: ["cover", "summary", "kpi", "inspections"],
  equipment: ["cover", "summary", "kpi", "equipment"],
  personnel: ["cover", "summary", "kpi", "personnel"],
  anomalies: ["cover", "summary", "kpi", "anomalies", "photos"],
};

/** Sections cochées par défaut ; les photos restent facultatives. */
export const DEFAULT_SECTIONS: Record<ReportType, ReportSectionId[]> = {
  global: ["cover", "summary", "kpi", "observations", "inspections", "equipment", "personnel", "anomalies"],
  observations: ["cover", "summary", "kpi", "observations"],
  inspections: ["cover", "summary", "kpi", "inspections"],
  equipment: ["cover", "summary", "kpi", "equipment"],
  personnel: ["cover", "summary", "kpi", "personnel"],
  anomalies: ["cover", "summary", "kpi", "anomalies"],
};

/** Sections de mise en forme : elles ne suffisent pas à constituer un rapport. */
export const NON_SUBSTANTIVE_SECTIONS: ReportSectionId[] = ["cover", "photos"];

export const DEFAULT_REPORT_AUTHOR = "Service HSE";

/** Version des conventions de calcul (formules du tableau de bord v1.3.0). */
export const REPORT_CALCULATION_VERSION = "hse-kpi-2026.1";

/** Nombre maximal d'observations illustrées dans un rapport. */
export const REPORT_MAX_PHOTOS = 24;

export const REPORT_DEMO_NOTICE = "Version de démonstration · données fictives · document sans valeur réglementaire";
