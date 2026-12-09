import { CalendarCheck, ShieldCheck } from "lucide-react";
import { formatPercent } from "@/lib/dashboard/format";
import type { CompletionKpi, ConformityKpi } from "@/lib/dashboard/inspections";

function Card({ icon: Icon, label, value, detail, missing }: { icon: typeof ShieldCheck; label: string; value: string; detail: string; missing: boolean }) {
  return (
    <div className="flex min-w-0 items-start gap-3 rounded-xl border border-line bg-white p-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-teal/10 text-brand-teal">
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-[12px] font-semibold text-ink-muted">{label}</p>
        <p className={missing ? "mt-1 text-lg font-bold text-ink-faint" : "mt-0.5 text-[26px] leading-tight font-bold tabular-nums"}>{value}</p>
        <p className="mt-0.5 text-xs text-ink-muted">{detail}</p>
      </div>
    </div>
  );
}

export function InspectionKpiCards({ completion, conformity, rangeLabel }: { completion: CompletionKpi; conformity: ConformityKpi; rangeLabel: string }) {
  const counted = conformity.conforming + conformity.nonConforming;
  return (
    <section aria-labelledby="dash-insp-title" className="mt-6">
      <h2 id="dash-insp-title" className="text-lg font-bold">Inspections</h2>
      <p className="text-[13px] text-ink-muted">{rangeLabel}</p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <Card icon={CalendarCheck} label="Échéances de la période réalisées" value={formatPercent(completion.rate)} missing={completion.rate === null}
          detail={completion.due === 0
            ? "N/D : aucune échéance enregistrée sur la période"
            : `${completion.completed} réalisée${completion.completed > 1 ? "s" : ""} / ${completion.due} échéance${completion.due > 1 ? "s" : ""} enregistrée${completion.due > 1 ? "s" : ""}`} />
        <Card icon={ShieldCheck} label="Contrôles conformes" value={counted ? `${conformity.conforming} / ${counted}` : "N/D"} missing={counted === 0}
          detail={counted
            ? `${formatPercent(conformity.rate, 1)} · « Non applicable » exclu${conformity.notApplicable ? ` (${conformity.notApplicable})` : ""}`
            : "Aucun contrôle conforme ou non conforme enregistré · « Non applicable » exclu"} />
      </div>
    </section>
  );
}
