"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Eye, FileSpreadsheet, FileText, History, Printer, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatTimestamp } from "@/components/reports/report-cover-page";
import { ReportCsvDialog } from "@/components/reports/report-csv-dialog";
import { exportReportCsv, exportReportExcel } from "@/components/reports/report-export";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { REPORT_TYPE_LABELS, REPORT_TYPE_ORDER } from "@/data/report-config";
import { formatDate } from "@/lib/dates";
import { normalizeText } from "@/lib/observation-utils";
import { deleteReportFromHistory, getReportHistory, getServerReportHistory, subscribeReportHistory } from "@/lib/reports/report-history";
import type { ReportSnapshot, ReportType } from "@/types/report";

export function useReportHistory() {
  return useSyncExternalStore(subscribeReportHistory, getReportHistory, getServerReportHistory);
}

/** Historique des instantanés : recherche, filtre par type, consultation et exports. */
export function ReportHistory({ onOpen }: { onOpen: (snapshot: ReportSnapshot, options?: { print?: boolean }) => void }) {
  const history = useReportHistory();
  const [query, setQuery] = useState("");
  const [type, setType] = useState<ReportType | "">("");
  const [deleting, setDeleting] = useState<ReportSnapshot | null>(null);
  const [csvDoc, setCsvDoc] = useState<ReportSnapshot | null>(null);

  const items = useMemo(() => {
    const q = normalizeText(query);
    return history.items.filter(
      (s) =>
        (!type || s.configuration.reportType === type) &&
        (!q || normalizeText([s.reference, s.title, s.typeLabel, s.siteDisplayName, s.configuration.preparedBy].join(" ")).includes(q)),
    );
  }, [history.items, query, type]);

  async function confirmDelete() {
    if (!deleting) return;
    const target = deleting;
    setDeleting(null);
    try {
      await deleteReportFromHistory(target.id);
      toast.success("Rapport supprimé de l'historique", { description: `${target.reference} · aucune donnée source n'a été modifiée.` });
    } catch (error) {
      toast.error("Suppression impossible", { description: error instanceof Error ? error.message : undefined });
    }
  }

  const loading = history.status === "idle" || history.status === "loading";

  return (
    <section aria-labelledby="report-history-title" className="rounded-[14px] border border-[#e5eaed] bg-white p-4 shadow-card sm:p-6">
      <h2 id="report-history-title" className="flex items-center gap-2 text-[19px] font-bold">
        <History className="size-5 text-brand-teal" aria-hidden /> Historique des rapports
      </h2>
      <p className="mt-1 text-sm text-ink-muted">Les rapports enregistrés conservent les données à leur date de génération (instantanés stockés dans ce navigateur).</p>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative sm:w-[300px]">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <Input aria-label="Rechercher un rapport" placeholder="Rechercher un rapport…" className="pl-9" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <NativeSelect aria-label="Filtrer par type de rapport" wrapperClassName="sm:w-[300px]" value={type} onChange={(e) => setType(e.target.value as ReportType | "")}>
          <option value="">Tous les types</option>
          {REPORT_TYPE_ORDER.map((t) => (
            <option key={t} value={t}>
              {REPORT_TYPE_LABELS[t]}
            </option>
          ))}
        </NativeSelect>
      </div>

      {history.status === "error" ? (
        <p role="alert" className="mt-4 rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
          {history.error}
        </p>
      ) : null}
      {history.invalid ? (
        <p className="mt-4 rounded-lg border border-[#f0e2bd] bg-[#fff8e6] px-4 py-2 text-sm text-[#6b5320]">
          {history.invalid} rapport{history.invalid > 1 ? "s" : ""} illisible{history.invalid > 1 ? "s" : ""} ignoré{history.invalid > 1 ? "s" : ""} (format non reconnu).
        </p>
      ) : null}

      <div className="mt-4">
        {loading ? (
          <p className="py-8 text-center text-sm text-ink-muted">Chargement de l&apos;historique…</p>
        ) : !history.items.length ? (
          <div className="rounded-xl border border-dashed border-line py-10 text-center">
            <p className="font-semibold">Aucun rapport enregistré</p>
            <p className="mt-1 text-sm text-ink-muted">Générez un rapport puis enregistrez-le dans l&apos;historique pour en conserver un instantané.</p>
          </div>
        ) : !items.length ? (
          <p className="py-8 text-center text-sm text-ink-muted">Aucun rapport ne correspond à la recherche.</p>
        ) : (
          <ul className="divide-y divide-line-soft rounded-xl border border-line-soft" aria-label="Rapports enregistrés">
            {items.map((s) => (
              <li key={s.id} className="flex flex-col gap-3 px-4 py-3.5 lg:flex-row lg:items-center" aria-label={`${s.reference} — ${s.title}`}>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold break-words">{s.title}</p>
                  <p className="text-xs text-ink-muted">
                    <span className="font-semibold text-ink-soft">{s.reference}</span> · {s.typeLabel}
                  </p>
                  <dl className="mt-1.5 grid grid-cols-1 gap-x-5 gap-y-0.5 text-[12.5px] text-ink-soft sm:grid-cols-2 xl:grid-cols-4">
                    <div>
                      <dt className="inline text-ink-muted">Chantier : </dt>
                      <dd className="inline">{s.siteDisplayName}</dd>
                    </div>
                    <div>
                      <dt className="inline text-ink-muted">Période : </dt>
                      <dd className="inline">
                        {formatDate(s.configuration.startDate)} – {formatDate(s.configuration.endDate)}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline text-ink-muted">Généré le : </dt>
                      <dd className="inline">{formatTimestamp(s.generatedAt)}</dd>
                    </div>
                    <div>
                      <dt className="inline text-ink-muted">Préparé par : </dt>
                      <dd className="inline">{s.configuration.preparedBy}</dd>
                    </div>
                  </dl>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="secondary" onClick={() => onOpen(s)} aria-label={`Consulter ${s.reference}`}>
                    <Eye aria-hidden /> Consulter
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => onOpen(s, { print: true })} aria-label={`Imprimer ${s.reference}`}>
                    <Printer aria-hidden /> Imprimer / PDF
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => void exportReportExcel(s)} aria-label={`Télécharger Excel ${s.reference}`}>
                    <FileSpreadsheet aria-hidden /> Excel
                  </Button>
                  <Button size="sm" variant="secondary" disabled={!s.tables.length} onClick={() => exportReportCsv(s, () => setCsvDoc(s))} aria-label={`Exporter CSV ${s.reference}`}>
                    <FileText aria-hidden /> CSV
                  </Button>
                  <Button size="sm" variant="destructive-outline" onClick={() => setDeleting(s)} aria-label={`Supprimer ${s.reference}`}>
                    <Trash2 aria-hidden /> Supprimer
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ReportCsvDialog doc={csvDoc} open={!!csvDoc} onOpenChange={(open) => !open && setCsvDoc(null)} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Supprimer ce rapport enregistré ?"
        description={
          deleting ? (
            <>
              « {deleting.title} » ({deleting.reference}) sera retiré de l&apos;historique avec ses copies de photos. Les observations, inspections,
              équipements, personnel et autres données de l&apos;application ne sont pas modifiés.
            </>
          ) : null
        }
        confirmLabel="Supprimer"
        onConfirm={() => void confirmDelete()}
      />
    </section>
  );
}
