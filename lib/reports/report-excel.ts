/**
 * Export Excel (.xlsx) d'un rapport, généré avec ExcelJS chargé à la demande.
 *
 * - « Synthèse » : métadonnées (période, chantier, date de génération, conventions) et résumé ;
 * - « Indicateurs HSE » : indicateurs chiffrés (valeurs numériques, « N/D » / « À renseigner »
 *   écrits en toutes lettres quand la valeur manque : jamais de zéro inventé) ;
 * - une feuille par tableau détaillé : en-têtes mis en forme, largeurs, filtre automatique,
 *   ligne d'en-tête figée, nombres et dates en cellules typées.
 * Les textes saisis par les utilisateurs sont protégés contre l'injection de formules.
 */
import type ExcelJSNamespace from "exceljs";
import { REPORT_DEMO_NOTICE } from "@/data/report-config";
import { formatMetric, neutralizeFormula, periodFileLabel, safeFileName } from "@/lib/reports/report-format";
import type { ReportCell, ReportColumn, ReportDocument, ReportMetric } from "@/types/report";

type ExcelJS = typeof ExcelJSNamespace;
type Worksheet = ExcelJSNamespace.Worksheet;

const NAVY = "FF112D3E";
const TEAL = "FF087D7D";
const HEADER_FILL = { type: "pattern", pattern: "solid", fgColor: { argb: TEAL } } as const;
const DATE_FORMAT = "dd/mm/yyyy";

async function loadExcelJS(): Promise<ExcelJS> {
  const mod = (await import("exceljs")) as unknown as ExcelJS & { default?: ExcelJS };
  return mod.default ?? mod;
}

/** « 2026-10-02 » → Date à minuit UTC (aucun décalage de fuseau dans Excel). */
function isoToDate(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : null;
}

function cellValue(value: ReportCell, column: ReportColumn): string | number | Date | null {
  if (value === null || value === "") return column.missingLabel ?? null;
  if (column.kind === "date" && typeof value === "string") return isoToDate(value) ?? neutralizeFormula(value);
  if (column.kind === "percent" && typeof value === "number") return value / 100;
  if (typeof value === "number") return value;
  return neutralizeFormula(value);
}

function styleHeader(ws: Worksheet, row: number) {
  const r = ws.getRow(row);
  r.font = { bold: true, color: { argb: "FFFFFFFF" } };
  r.alignment = { vertical: "middle", wrapText: true };
  r.height = 30;
  r.eachCell((c) => {
    c.fill = HEADER_FILL;
  });
}

function metricCell(m: ReportMetric): string | number {
  if (m.value === null) return m.missingLabel;
  if (m.kind === "percent") return m.value / 100;
  return Number(m.value.toFixed(m.kind === "rate" ? 2 : 1));
}

export async function buildReportWorkbook(doc: ReportDocument): Promise<ExcelJSNamespace.Workbook> {
  const ExcelJS = await loadExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = "GMC HSE — version de démonstration";
  wb.created = new Date(doc.generatedAt);
  wb.title = doc.title;
  wb.subject = doc.typeLabel;

  // --- Synthèse
  const ws = wb.addWorksheet("Synthèse", { views: [{ showGridLines: false }] });
  ws.columns = [{ width: 30 }, { width: 90 }];
  ws.addRow(["GMC · Service HSE"]).font = { bold: true, size: 11, color: { argb: TEAL } };
  ws.addRow([neutralizeFormula(doc.title)]).font = { bold: true, size: 16, color: { argb: NAVY } };
  ws.addRow([]);
  const meta: Array<[string, string | Date]> = [
    ["Référence", doc.reference],
    ["Type de rapport", doc.typeLabel],
    ["Chantier", neutralizeFormula(doc.siteDisplayName)],
    ["Période du", isoToDate(doc.configuration.startDate) ?? doc.configuration.startDate],
    ["Période au", isoToDate(doc.configuration.endDate) ?? doc.configuration.endDate],
    ["Préparé par", neutralizeFormula(doc.configuration.preparedBy)],
    ["Généré le", new Date(doc.generatedAt)],
    ["Situation des documents et formations au", isoToDate(doc.generatedOn) ?? doc.generatedOn],
    ["Conventions de calcul", doc.calculationVersion],
    ["Avertissement", REPORT_DEMO_NOTICE],
  ];
  for (const [label, value] of meta) {
    const row = ws.addRow([label, value]);
    row.getCell(1).font = { bold: true, color: { argb: NAVY } };
    if (value instanceof Date) row.getCell(2).numFmt = label === "Généré le" ? "dd/mm/yyyy hh:mm" : DATE_FORMAT;
    row.getCell(2).alignment = { horizontal: "left", wrapText: true };
  }
  if (doc.executiveSummary.length) {
    ws.addRow([]);
    ws.addRow(["Résumé exécutif"]).font = { bold: true, size: 12, color: { argb: NAVY } };
    for (const line of doc.executiveSummary) {
      const row = ws.addRow(["", neutralizeFormula(line)]);
      row.getCell(2).alignment = { wrapText: true, vertical: "top" };
    }
  }
  ws.addRow([]);
  ws.addRow(["Sections incluses", doc.sections.map((s) => s.title).join(" · ")]).getCell(1).font = { bold: true };

  // --- Indicateurs
  const metrics = doc.sections.flatMap((s) => s.metrics.map((m) => ({ section: s.title, m })));
  if (metrics.length) {
    const wsK = wb.addWorksheet("Indicateurs HSE", { views: [{ state: "frozen", ySplit: 1 }] });
    wsK.columns = [
      { header: "Section", width: 26 },
      { header: "Indicateur", width: 38 },
      { header: "Valeur", width: 16 },
      { header: "Affichage", width: 18 },
      { header: "Précision", width: 48 },
    ];
    styleHeader(wsK, 1);
    for (const { section, m } of metrics) {
      const row = wsK.addRow([section, m.label, metricCell(m), formatMetric(m), m.detail ?? ""]);
      const c = row.getCell(3);
      if (typeof c.value === "number") c.numFmt = m.kind === "percent" ? "0.0%" : m.kind === "rate" ? "0.00" : "#,##0.#";
    }
    wsK.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 5 } };
  }

  // --- Tableaux détaillés
  for (const t of doc.tables) {
    const sheet = wb.addWorksheet(t.sheetName.slice(0, 31), { views: [{ state: "frozen", ySplit: 1 }] });
    sheet.columns = t.columns.map((c) => ({ header: c.kind === "percent" ? `${c.label} (%)` : c.label, key: c.key, width: c.width }));
    styleHeader(sheet, 1);
    for (const r of t.rows) {
      const row = sheet.addRow(r.map((v, i) => cellValue(v, t.columns[i])));
      t.columns.forEach((c, i) => {
        const cell = row.getCell(i + 1);
        if (c.kind === "date" && cell.value instanceof Date) cell.numFmt = DATE_FORMAT;
        if (c.kind === "percent" && typeof cell.value === "number") cell.numFmt = "0.0%";
        if (c.kind === "number" && typeof cell.value === "number") cell.numFmt = Number.isInteger(cell.value) ? "#,##0" : "#,##0.00";
        cell.alignment = { vertical: "top", wrapText: !!c.wrap };
      });
    }
    if (t.rows.length) sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: t.columns.length } };
    else sheet.addRow([t.emptyLabel]);
  }
  return wb;
}

export async function reportWorkbookBuffer(doc: ReportDocument): Promise<ArrayBuffer> {
  const wb = await buildReportWorkbook(doc);
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

/** GMC-HSE-Rapport-global-HSE-2026-12.xlsx */
export function reportExcelFileName(doc: Pick<ReportDocument, "typeLabel" | "configuration">): string {
  return `GMC-HSE-${safeFileName(doc.typeLabel)}-${periodFileLabel(doc.configuration.startDate, doc.configuration.endDate)}.xlsx`;
}

export async function downloadReportExcel(doc: ReportDocument): Promise<void> {
  const buffer = await reportWorkbookBuffer(doc);
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = reportExcelFileName(doc);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

