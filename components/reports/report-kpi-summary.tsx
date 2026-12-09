import { formatMetric } from "@/lib/reports/report-format";
import { cn } from "@/lib/utils";
import type { ReportMetric } from "@/types/report";

/** Cartes d'indicateurs compactes ; l'état « à surveiller » est aussi écrit en toutes lettres. */
export function ReportKpiSummary({ metrics }: { metrics: ReportMetric[] }) {
  if (!metrics.length) return null;
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {metrics.map((m) => (
        <div
          key={m.id}
          className={cn(
            "report-avoid-break rounded-md border-l-[3px] bg-[#edf4f5] px-3 py-2",
            m.tone === "danger" ? "border-[#a92d38]" : m.tone === "warning" ? "border-[#b98a1e]" : "border-[#087d7d]",
          )}
        >
          <p className="text-[11px] leading-tight text-[#4c5f68]">{m.label}</p>
          <p className="mt-1 text-[19px] leading-none font-bold text-[#112d3e] tabular-nums">{formatMetric(m)}</p>
          {m.detail || (m.tone && m.tone !== "neutral" && m.value) ? (
            <p className="mt-1 text-[10.5px] leading-tight text-ink-muted">
              {m.tone === "danger" && m.value ? "À traiter en priorité · " : m.tone === "warning" && m.value ? "À surveiller · " : ""}
              {m.detail}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}
