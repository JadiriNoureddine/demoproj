/**
 * Module Rapports (v1.5.0).
 *
 * Un rapport généré (`ReportDocument`) est autonome : libellés, valeurs calculées, tableaux et
 * références de photos y sont recopiés au moment de la génération. L'aperçu, l'impression et
 * les exports ne lisent que ce document ; un instantané enregistré (`ReportSnapshot`) est donc
 * insensible aux modifications ultérieures des données sources.
 */
import type { IsoDate } from "@/types/observation";
import type { SiteId } from "@/types/site";

export const REPORT_TYPES = ["global", "observations", "inspections", "equipment", "personnel", "anomalies"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export const REPORT_SECTIONS = [
  "cover",
  "summary",
  "kpi",
  "observations",
  "inspections",
  "equipment",
  "personnel",
  "anomalies",
  "photos",
] as const;
export type ReportSectionId = (typeof REPORT_SECTIONS)[number];

export interface ReportConfiguration {
  reportType: ReportType;
  /** Titre personnalisé ; vide = titre du type de rapport. */
  title: string;
  /** `null` : tous les chantiers. */
  siteId: SiteId | null;
  startDate: IsoDate;
  endDate: IsoDate;
  preparedBy: string;
  selectedSections: ReportSectionId[];
  includePhotos: boolean;
}

/** Valeur d'une cellule : texte, nombre, date « AAAA-MM-JJ » (colonne `date`) ou absence. */
export type ReportCell = string | number | null;

export type ReportColumnKind = "text" | "number" | "date" | "percent";

export interface ReportColumn {
  key: string;
  label: string;
  kind: ReportColumnKind;
  /** Largeur indicative (caractères) pour l'export Excel. */
  width: number;
  /** Texte long : retour à la ligne. */
  wrap?: boolean;
  /** Libellé d'une cellule vide (par défaut « — ») : « À renseigner », « N/D »… */
  missingLabel?: string;
}

export const REPORT_TABLE_IDS = [
  "observations",
  "inspections",
  "inspectionAnomalies",
  "equipment",
  "documents",
  "personnel",
  "trainings",
  "anomalies",
  "monthly",
] as const;
export type ReportTableId = (typeof REPORT_TABLE_IDS)[number];

export interface ReportTable {
  id: ReportTableId;
  title: string;
  /** Nom de la feuille Excel (31 caractères au plus). */
  sheetName: string;
  /** Nom court utilisé dans le nom du fichier CSV. */
  fileLabel: string;
  columns: ReportColumn[];
  rows: ReportCell[][];
  /** Message affiché si le tableau est vide. */
  emptyLabel: string;
}

export type ReportMetricKind = "count" | "percent" | "rate" | "measure";

export interface ReportMetric {
  id: string;
  label: string;
  /** `null` : non disponible (jamais remplacé par zéro). */
  value: number | null;
  kind: ReportMetricKind;
  /** Libellé d'une valeur absente : « N/D » (non calculable) ou « À renseigner » (non saisie). */
  missingLabel: "N/D" | "À renseigner";
  /** Précision, ex. « 12 / 15 anomalies clôturées ». */
  detail?: string;
  /** Mise en évidence (valeur à surveiller), toujours accompagnée d'un libellé. */
  tone?: "neutral" | "warning" | "danger";
}

export interface ReportChartDatum {
  label: string;
  value: number;
}

export interface ReportChart {
  id: string;
  title: string;
  /** Unité affichée sous le graphique. */
  unit: string;
  data: ReportChartDatum[];
  /** Tableau détaillé avec lequel les valeurs se rapprochent. */
  reconcilesWith?: string;
}

export interface ReportSection {
  id: Exclude<ReportSectionId, "cover">;
  title: string;
  /** Section décrivant l'état courant (statuts de documents, formations…). */
  asOfGeneration: boolean;
  paragraphs: string[];
  notices: string[];
  metrics: ReportMetric[];
  charts: ReportChart[];
  tableIds: ReportTableId[];
}

export interface ReportPhotoEntry {
  observationId: string;
  caption: string;
  /** Référence d'image : source (`img-…`, `demo:…`) dans un aperçu, copie propre au rapport (`report:…`) dans un instantané. */
  before: string | null;
  after: string | null;
  /** Vrai si l'observation est une anomalie (photo « après » attendue). */
  expectsAfter: boolean;
}

export interface ReportDocument {
  id: string;
  reference: string;
  configuration: ReportConfiguration;
  /** Libellés figés à la génération. */
  typeLabel: string;
  title: string;
  siteDisplayName: string;
  generatedAt: string;
  /** Date (locale) de génération : base des statuts « à la date de génération ». */
  generatedOn: IsoDate;
  executiveSummary: string[];
  sections: ReportSection[];
  tables: ReportTable[];
  photos: ReportPhotoEntry[];
  /** Photos non incluses (limite d'affichage). */
  omittedPhotos: number;
  /** Aucun enregistrement ne correspond au périmètre. */
  isEmpty: boolean;
  calculationVersion: string;
}

export const REPORT_SNAPSHOT_SCHEMA_VERSION = 1;

export interface ReportSnapshot extends ReportDocument {
  schemaVersion: typeof REPORT_SNAPSHOT_SCHEMA_VERSION;
  savedAt: string;
  /** Copies d'images détenues par le rapport (identifiants du magasin `images`). */
  imageIds: string[];
}
