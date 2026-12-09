"use client";

import { createPortal } from "react-dom";
import { CalendarClock, Info } from "lucide-react";
import { GmcLogo } from "@/components/layout/gmc-logo";
import { ReportChart } from "@/components/reports/report-chart";
import { ReportCoverPage, formatTimestamp } from "@/components/reports/report-cover-page";
import { ReportDataTable } from "@/components/reports/report-data-table";
import { ReportKpiSummary } from "@/components/reports/report-kpi-summary";
import { ReportPhotoGallery } from "@/components/reports/report-photo-gallery";
import { REPORT_DEMO_NOTICE } from "@/data/report-config";
import { usePrintSlot } from "@/hooks/use-print-slot";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { ReportDocument } from "@/types/report";

/** Document du rapport, rendu uniquement à partir du document généré (ou de l'instantané). */
export function ReportDocumentView({ doc, variant }: { doc: ReportDocument; variant: "screen" | "print" }) {
  const hasCover = doc.configuration.selectedSections.includes("cover");
  const tables = new Map(doc.tables.map((t) => [t.id, t]));
  return (
    <article lang="fr" className={cn("report-document bg-white text-[#142d3e]", variant === "screen" && "px-5 py-6 sm:px-10 sm:py-9")}>
      {hasCover ? (
        <ReportCoverPage doc={doc} />
      ) : (
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#087d7d] pb-3">
          <GmcLogo className="scale-75 origin-left" />
          <div className="text-right">
            <p className="text-[18px] font-bold text-[#112d3e]">{doc.title}</p>
            <p className="text-[12px] text-ink-muted">
              {doc.siteDisplayName} · du {formatDate(doc.configuration.startDate)} au {formatDate(doc.configuration.endDate)} · {doc.reference}
            </p>
          </div>
        </header>
      )}

      <div className={cn(hasCover && "report-after-cover mt-10")}>
        {doc.isEmpty ? (
          <div className="report-avoid-break my-6 rounded-lg border border-dashed border-[#c9d4d9] bg-[#f7fafb] px-5 py-6 text-center">
            <p className="font-bold text-[#112d3e]">Aucune donnée pour ce périmètre</p>
            <p className="mt-1 text-[13px] text-ink-muted">
              Aucun enregistrement ne correspond au chantier et à la période sélectionnés. Les sections ci-dessous sont conservées pour mémoire.
            </p>
          </div>
        ) : null}

        {doc.sections.map((s, index) => (
          <section key={s.id} className="report-section mt-7 first:mt-0" aria-labelledby={`rs-${s.id}`}>
            <h2 id={`rs-${s.id}`} className="report-keep-with-next border-b-2 border-[#087d7d] pb-2 text-[18px] font-bold text-[#112d3e]">
              {index + 1}. {s.title}
            </h2>
            {s.asOfGeneration ? (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded bg-[#eef3f5] px-2 py-1 text-[11.5px] font-semibold text-[#39525d]">
                <CalendarClock className="size-3.5" aria-hidden />
                Situation à la date de génération ({formatDate(doc.generatedOn)})
              </p>
            ) : null}
            {s.paragraphs.map((p, i) => (
              <p key={i} className="mt-2.5 text-[13px] leading-relaxed">
                {p}
              </p>
            ))}
            {s.notices.map((n, i) => (
              <p key={i} className="report-avoid-break mt-2.5 flex gap-2 border-l-[3px] border-[#d7a23d] bg-[#fff7e5] px-3 py-2 text-[12px] text-[#6b5320]">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                <span>{n}</span>
              </p>
            ))}
            {s.metrics.length ? (
              <div className="mt-3">
                <ReportKpiSummary metrics={s.metrics} />
              </div>
            ) : null}
            {s.charts.length ? (
              <div className="mt-3 grid gap-3">
                {s.charts.map((c) => (
                  <ReportChart key={c.id} chart={c} variant={variant} />
                ))}
              </div>
            ) : null}
            {s.tableIds.map((id) => {
              const t = tables.get(id);
              return t ? <ReportDataTable key={id} table={t} /> : null;
            })}
            {s.id === "photos" ? (
              <div className="mt-3">
                <ReportPhotoGallery photos={doc.photos} />
              </div>
            ) : null}
          </section>
        ))}

        <footer className="report-footer mt-8 border-t border-[#dce5e8] pt-3 text-[11px] text-[#75838a]">
          GMC · Service HSE — {doc.reference} · généré le {formatTimestamp(doc.generatedAt)} · {REPORT_DEMO_NOTICE}
          <br />
          Conventions de calcul : {doc.calculationVersion} (formules du module « Indicateurs clés HSE »).
        </footer>
      </div>
    </article>
  );
}

const cssString = (value: string) => `"${value.replace(/["\\\n]/g, " ")}"`;

/**
 * Version imprimable, montée dans <body> et masquée à l'écran (voir globals.css) : seul ce bloc
 * est imprimé. Pied de page et numéros de page via les marges de page CSS (`@page`), pris en
 * charge par Chrome / Edge récents ; les autres navigateurs impriment le pied de fin de document.
 */
export function PrintableReport({ doc }: { doc: ReportDocument }) {
  const active = usePrintSlot();
  if (typeof document === "undefined" || !active) return null;
  const footer = cssString(`GMC · Service HSE — ${doc.reference} · Version de démonstration`);
  return createPortal(
    <div className="print-report report-print" aria-hidden>
      <style>{`@page report { size: A4; margin: 14mm 13mm 16mm; @bottom-left { content: ${footer}; font: 8pt sans-serif; color: #75838a; } @bottom-right { content: "Page " counter(page) " / " counter(pages); font: 8pt sans-serif; color: #75838a; } }`}</style>
      <ReportDocumentView doc={doc} variant="print" />
    </div>,
    document.body,
  );
}
