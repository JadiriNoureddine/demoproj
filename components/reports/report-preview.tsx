"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Archive, Eye, FileSpreadsheet, FileText, LoaderCircle, Printer, Save, X } from "lucide-react";
import { ReportCsvDialog } from "@/components/reports/report-csv-dialog";
import { formatTimestamp } from "@/components/reports/report-cover-page";
import { PrintableReport, ReportDocumentView } from "@/components/reports/report-document";
import { exportReportCsv, exportReportExcel, printReportWhenReady } from "@/components/reports/report-export";
import { Button } from "@/components/ui/button";
import type { ReportDocument, ReportSnapshot } from "@/types/report";

export type PreviewState =
  | { kind: "draft"; doc: ReportDocument; autoPrint?: false }
  | { kind: "snapshot"; doc: ReportSnapshot; autoPrint?: boolean };

/**
 * Aperçu d'un rapport : document A4 et barre d'outils (impression, Excel, CSV, enregistrement).
 * Un aperçu non enregistré est distingué d'un instantané de l'historique.
 */
export function ReportPreview({
  state,
  onClose,
  onSave,
  saving,
}: {
  state: PreviewState | null;
  onClose: () => void;
  onSave: (doc: ReportDocument) => void;
  saving: boolean;
}) {
  const [csvOpen, setCsvOpen] = useState(false);
  const printed = useRef<string | null>(null);
  const doc = state?.doc ?? null;

  useEffect(() => {
    if (state?.kind === "snapshot" && state.autoPrint && printed.current !== state.doc.id) {
      printed.current = state.doc.id;
      void printReportWhenReady();
    }
  }, [state]);

  return (
    <DialogPrimitive.Root open={!!state} onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-[3px] data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className="fixed inset-0 z-50 flex flex-col outline-none sm:inset-x-4 sm:top-4 sm:bottom-4 sm:mx-auto sm:max-w-[1000px] sm:overflow-hidden sm:rounded-2xl"
          aria-describedby="report-preview-status"
        >
          {doc && state ? (
            <>
              <div className="flex flex-wrap items-center gap-2 border-b border-line bg-white px-3 py-3 sm:px-4">
                <div className="mr-auto flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-brand-teal/10 px-2.5 py-1.5 text-[13px] font-semibold text-brand-teal" aria-current="page">
                    <Eye className="size-4" aria-hidden /> Aperçu
                  </span>
                  <div className="min-w-0">
                    <DialogPrimitive.Title className="truncate text-sm font-bold">{doc.title}</DialogPrimitive.Title>
                    <p id="report-preview-status" className="truncate text-xs text-ink-muted">
                      {state.kind === "snapshot"
                        ? `Instantané enregistré le ${formatTimestamp(state.doc.savedAt)} · données figées`
                        : `Aperçu non enregistré · généré le ${formatTimestamp(doc.generatedAt)}`}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button size="sm" variant="secondary" onClick={() => void printReportWhenReady()}>
                    <Printer aria-hidden /> Imprimer / Enregistrer en PDF
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => void exportReportExcel(doc)}>
                    <FileSpreadsheet aria-hidden /> Télécharger Excel
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!doc.tables.length}
                    title={doc.tables.length ? undefined : "Aucun tableau détaillé dans ce rapport"}
                    onClick={() => exportReportCsv(doc, () => setCsvOpen(true))}
                  >
                    <FileText aria-hidden /> Exporter CSV
                  </Button>
                  {state.kind === "draft" ? (
                    <Button size="sm" onClick={() => onSave(doc)} disabled={saving}>
                      {saving ? <LoaderCircle className="animate-spin" aria-hidden /> : <Save aria-hidden />} Enregistrer dans l&apos;historique
                    </Button>
                  ) : (
                    <span className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-green/10 px-3 text-[13px] font-semibold text-brand-green">
                      <Archive className="size-4" aria-hidden /> Enregistré · {doc.reference}
                    </span>
                  )}
                  <DialogPrimitive.Close asChild>
                    <Button size="sm" variant="ghost" aria-label="Fermer l'aperçu">
                      <X aria-hidden /> Fermer
                    </Button>
                  </DialogPrimitive.Close>
                </div>
              </div>
              {state.kind === "draft" ? (
                <p className="border-b border-[#f0e2bd] bg-[#fff8e6] px-4 py-2 text-xs text-[#6b5320]">
                  Cet aperçu reflète les données au moment de la génération. Enregistrez-le pour en conserver un instantané figé ; les modifications ultérieures des données ne le changeront pas.
                </p>
              ) : null}
              <div className="flex-1 overflow-y-auto bg-[#e3e9ee] px-0 py-0 sm:px-6 sm:py-6">
                <div className="mx-auto w-full max-w-[850px] shadow-[0_2px_14px_rgba(25,51,64,0.12)]">
                  <ReportDocumentView doc={doc} variant="screen" />
                </div>
              </div>
              <PrintableReport doc={doc} />
              <ReportCsvDialog doc={doc} open={csvOpen} onOpenChange={setCsvOpen} />
            </>
          ) : (
            <DialogPrimitive.Title className="sr-only">Aperçu du rapport</DialogPrimitive.Title>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
