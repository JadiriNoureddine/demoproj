"use client";

import { toast } from "sonner";
import { downloadReportCsv } from "@/lib/reports/report-csv";
import type { ReportDocument } from "@/types/report";

/**
 * Ouvre la boîte d'impression du navigateur (l'utilisateur peut y choisir « Enregistrer au
 * format PDF ») après le chargement des photos du document imprimable (4 s au plus).
 */
export async function printReportWhenReady(): Promise<void> {
  const deadline = Date.now() + 4000;
  // Laisse le portail d'impression se monter.
  await new Promise((r) => requestAnimationFrame(() => r(null)));
  while (Date.now() < deadline && document.querySelector('.report-print [data-report-image="loading"]')) {
    await new Promise((r) => setTimeout(r, 100));
  }
  window.print();
}

export async function exportReportExcel(doc: ReportDocument): Promise<void> {
  const id = toast.loading("Préparation du fichier Excel…");
  try {
    // ExcelJS n'est chargé qu'à ce moment.
    const { downloadReportExcel } = await import("@/lib/reports/report-excel");
    await downloadReportExcel(doc);
    toast.success("Fichier Excel téléchargé", { id, description: `${doc.reference} · synthèse, indicateurs et ${doc.tables.length} tableau(x) détaillé(s).` });
  } catch (error) {
    toast.error("Export Excel impossible", { id, description: error instanceof Error ? error.message : undefined });
  }
}

/** Un seul tableau : export direct ; plusieurs : choix du tableau (`choose`). */
export function exportReportCsv(doc: ReportDocument, choose: () => void) {
  if (doc.tables.length === 1) {
    downloadReportCsv(doc, doc.tables[0]);
    return;
  }
  choose();
}
