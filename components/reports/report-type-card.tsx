import { BarChart3, ClipboardList, HardHat, ShieldCheck, TriangleAlert, Users, type LucideIcon } from "lucide-react";
import { REPORT_TYPE_DESCRIPTIONS, REPORT_TYPE_LABELS } from "@/data/report-config";
import { cn } from "@/lib/utils";
import type { ReportType } from "@/types/report";

export const REPORT_TYPE_ICONS: Record<ReportType, LucideIcon> = {
  global: BarChart3,
  observations: ClipboardList,
  inspections: ShieldCheck,
  equipment: HardHat,
  personnel: Users,
  anomalies: TriangleAlert,
};

export function ReportTypeCard({ type, selected, onSelect }: { type: ReportType; selected: boolean; onSelect: () => void }) {
  const Icon = REPORT_TYPE_ICONS[type];
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "flex min-h-[130px] flex-col items-start rounded-xl border bg-white p-[18px] text-left shadow-card transition-colors hover:border-brand-teal/60 focus-visible:ring-[3px] focus-visible:ring-brand-teal/30 focus-visible:outline-none",
        selected ? "border-2 border-brand-teal bg-[#f8fdfc] p-[17px]" : "border-[#e3e9eb]",
      )}
    >
      <span className="mb-2.5 flex size-9 items-center justify-center rounded-lg bg-[#e5f1ed] text-brand-teal">
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="mb-1.5 block text-[15px] font-bold text-ink">{REPORT_TYPE_LABELS[type]}</span>
      <span className="text-[13px] leading-relaxed text-ink-muted">{REPORT_TYPE_DESCRIPTIONS[type]}</span>
      {selected ? <span className="sr-only">(sélectionné)</span> : null}
    </button>
  );
}
