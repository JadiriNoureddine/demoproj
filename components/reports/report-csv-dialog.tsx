"use client";

import { useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { downloadReportCsv, reportCsvFileName } from "@/lib/reports/report-csv";
import type { ReportDocument } from "@/types/report";

/**
 * Choix du tableau à exporter : un fichier CSV par tableau (structures différentes jamais
 * fusionnées).
 */
export function ReportCsvDialog({ doc, open, onOpenChange }: { doc: ReportDocument | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {doc ? <CsvChooser key={doc.id} doc={doc} onDone={() => onOpenChange(false)} /> : null}
    </Dialog>
  );
}

function CsvChooser({ doc, onDone }: { doc: ReportDocument; onDone: () => void }) {
  const [tableId, setTableId] = useState(doc.tables[0]?.id ?? "");
  const table = doc.tables.find((t) => t.id === tableId);
  return (
    <DialogContent size="md" title="Exporter un tableau en CSV" description="Un fichier par tableau · UTF-8 avec BOM · séparateur point-virgule.">
      <DialogBody>
        <fieldset>
          <legend className="sr-only">Tableau à exporter</legend>
          <div className="space-y-2">
            {doc.tables.map((t) => (
              <label key={t.id} className="flex cursor-pointer items-start gap-3 rounded-lg border border-line px-3 py-2.5 has-[:checked]:border-brand-teal has-[:checked]:bg-brand-teal/5">
                <input type="radio" name="csv-table" value={t.id} checked={tableId === t.id} onChange={() => setTableId(t.id)} className="mt-1 accent-[#087d7d]" />
                <span>
                  <span className="block text-sm font-semibold">{t.title}</span>
                  <span className="block text-xs text-ink-muted">
                    {t.rows.length} ligne{t.rows.length > 1 ? "s" : ""} · {reportCsvFileName(doc, t)}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </DialogBody>
      <DialogFooter>
        <Button variant="secondary" onClick={onDone}>
          Annuler
        </Button>
        <Button
          disabled={!table}
          onClick={() => {
            if (!table) return;
            downloadReportCsv(doc, table);
            onDone();
          }}
        >
          <FileSpreadsheet aria-hidden /> Exporter le CSV
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
