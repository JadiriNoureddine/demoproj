import { GmcLogo } from "@/components/layout/gmc-logo";
import { formatDate } from "@/lib/dates";
import type { ReportDocument } from "@/types/report";

export function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short" }).format(d);
}

export function ReportCoverPage({ doc }: { doc: ReportDocument }) {
  return (
    <section className="report-cover flex min-h-[560px] flex-col justify-between border-t-[5px] border-[#087d7d] pt-7 pb-4" aria-label="Page de garde">
      <GmcLogo className="self-start" />
      <div className="my-10 text-center">
        <p className="text-[11px] font-bold tracking-[0.2em] text-[#77858a]">LA GÉNÉRALE DES MINES ET CARRIÈRES · SERVICE HSE</p>
        <h1 className="mt-4 text-[28px] leading-tight font-bold text-[#112d3e] sm:text-[34px]">{doc.title}</h1>
        {doc.title !== doc.typeLabel ? <p className="mt-2 text-[14px] text-ink-muted">{doc.typeLabel}</p> : null}
        <p className="mt-5 text-[19px] font-semibold text-[#112d3e]">{doc.siteDisplayName}</p>
        <p className="mt-1.5 text-[14px]">
          Période du {formatDate(doc.configuration.startDate)} au {formatDate(doc.configuration.endDate)}
        </p>
      </div>
      <dl className="grid grid-cols-1 gap-4 border-t border-[#dce5e8] pt-5 text-[13px] sm:grid-cols-2">
        <div>
          <dt className="text-ink-muted">Référence</dt>
          <dd className="font-bold">{doc.reference}</dd>
        </div>
        <div>
          <dt className="text-ink-muted">Préparé par</dt>
          <dd className="font-bold">{doc.configuration.preparedBy}</dd>
        </div>
        <div>
          <dt className="text-ink-muted">Généré le</dt>
          <dd>{formatTimestamp(doc.generatedAt)}</dd>
        </div>
        <div>
          <dt className="text-ink-muted">Statut</dt>
          <dd>Version de démonstration · données fictives</dd>
        </div>
      </dl>
    </section>
  );
}
