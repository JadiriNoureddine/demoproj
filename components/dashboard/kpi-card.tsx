import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Carte d'indicateur : libellé, valeur (les valeurs absentes sont affichées en gris) et précision. */
export function KpiCard({ label, value, unit, detail, missing, className, accent }: {
  label: string;
  value: string;
  unit?: string;
  detail?: ReactNode;
  missing?: boolean;
  className?: string;
  accent?: string;
}) {
  return (
    <div className={cn("min-w-0 rounded-xl border border-line bg-white p-4", className)} style={accent ? { borderTop: `3px solid ${accent}` } : undefined}>
      <p className="text-[12px] font-semibold text-ink-muted">{label}</p>
      <p className={cn("mt-1.5 font-bold tracking-tight tabular-nums", missing ? "text-lg text-ink-faint" : "text-[26px] leading-tight text-ink")}>
        {value}
        {unit && !missing ? <span className="ml-1 text-sm font-semibold text-ink-muted">{unit}</span> : null}
      </p>
      {detail ? <div className="mt-1 text-xs text-ink-muted">{detail}</div> : null}
    </div>
  );
}
