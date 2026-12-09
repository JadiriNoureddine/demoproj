import { CircleCheck, TriangleAlert } from "lucide-react";
import { coverageText, type MonthAggregate } from "@/lib/dashboard/monthly";

/** Couverture des bilans de la période : signale une période incomplète. */
export function CoverageNotice({ agg }: { agg: MonthAggregate }) {
  if (agg.isComplete) {
    return (
      <p role="status" className="flex items-start gap-2 rounded-lg bg-[#e7f3ef] px-3 py-2 text-[13px] text-[#286c51]">
        <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        {coverageText(agg)} · Période complète.
      </p>
    );
  }
  const missingValues = agg.reportsFound === agg.sitesExpected;
  return (
    <p role="status" className="flex items-start gap-2 rounded-r-lg border-l-4 border-[#c69a46] bg-[#fff8e7] px-3 py-2 text-[13px] text-[#7a5a17]">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        {coverageText(agg)}
        {missingValues ? " (valeurs à renseigner)" : ""} · Les périodes incomplètes ne produisent pas de taux global.
      </span>
    </p>
  );
}
