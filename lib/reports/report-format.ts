/** Mise en forme des valeurs d'un rapport (aperçu, impression, CSV). */
import { formatMeasure, formatPercent, formatRate } from "@/lib/dashboard/format";
import { formatDate } from "@/lib/dates";
import type { ReportCell, ReportColumn, ReportMetric } from "@/types/report";

const numberFr = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

export function formatCell(value: ReportCell, column: ReportColumn): string {
  if (value === null || value === "") return column.missingLabel ?? "—";
  switch (column.kind) {
    case "date":
      return typeof value === "string" ? formatDate(value, value) : String(value);
    case "percent":
      return typeof value === "number" ? formatPercent(value) : String(value);
    case "number":
      return typeof value === "number" ? numberFr.format(value) : String(value);
    default:
      return String(value);
  }
}

export function formatMetric(m: ReportMetric): string {
  if (m.value === null) return m.missingLabel;
  switch (m.kind) {
    case "percent":
      return formatPercent(m.value);
    case "rate":
      return formatRate(m.value);
    case "measure":
      return formatMeasure(m.value, 1);
    default:
      return numberFr.format(m.value);
  }
}

/** « 2026-12 » si la période tient dans un mois, sinon « 2026-10-01_2026-12-09 ». */
export function periodFileLabel(start: string, end: string): string {
  return start.slice(0, 7) === end.slice(0, 7) ? start.slice(0, 7) : `${start}_${end}`;
}

/** Nom de fichier sûr (accents retirés, caractères spéciaux remplacés). */
export function safeFileName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Neutralise une valeur saisie qui serait interprétée comme une formule par un tableur. */
export function neutralizeFormula(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}
