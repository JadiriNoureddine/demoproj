/**
 * Export CSV d'un tableau de rapport.
 *
 * Format : UTF-8 avec BOM (accents lisibles dans Excel), séparateur point-virgule (usage des
 * tableurs configurés en français, où la virgule est le séparateur décimal), fin de ligne CRLF,
 * toutes les valeurs entre guillemets. Les textes commençant par = + - @ sont préfixés d'une
 * apostrophe (protection contre l'injection de formules). Un fichier = un tableau : des tableaux
 * de structures différentes ne sont jamais fusionnés.
 */
import { csvCell, downloadCsv } from "@/lib/observation-utils";
import { formatCell, periodFileLabel, safeFileName } from "@/lib/reports/report-format";
import type { ReportCell, ReportColumn, ReportDocument, ReportTable } from "@/types/report";

export const CSV_SEPARATOR = ";";

function csvValue(value: ReportCell, column: ReportColumn): string {
  if (value === null || value === "") return column.missingLabel ?? "";
  if (typeof value === "number") {
    // Nombre brut, virgule décimale, sans séparateur de milliers ni symbole « % ».
    return String(Number(value.toFixed(column.kind === "percent" ? 1 : 2))).replace(".", ",");
  }
  return formatCell(value, column);
}

export function reportTableToCsv(table: ReportTable): string {
  const header = table.columns.map((c) => csvCell(c.kind === "percent" ? `${c.label} (%)` : c.label)).join(CSV_SEPARATOR);
  const rows = table.rows.map((row) => row.map((v, i) => csvCell(csvValue(v, table.columns[i]))).join(CSV_SEPARATOR));
  return [header, ...rows].join("\r\n");
}

/** GMC-HSE-Observations-2026-12.csv */
export function reportCsvFileName(doc: Pick<ReportDocument, "configuration">, table: Pick<ReportTable, "fileLabel">): string {
  return `GMC-HSE-${safeFileName(table.fileLabel)}-${periodFileLabel(doc.configuration.startDate, doc.configuration.endDate)}.csv`;
}

export function downloadReportCsv(doc: ReportDocument, table: ReportTable) {
  downloadCsv(reportTableToCsv(table), reportCsvFileName(doc, table));
}
