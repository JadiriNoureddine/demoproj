import { cn } from "@/lib/utils";

/** Compteur dynamique « n / total contrôles renseignés ». */
export function InspectionProgress({ done, total, nonConforming }: { done: number; total: number; nonConforming: number }) {
  const complete = done === total;
  return (
    <div className="min-w-0 flex-1" aria-live="polite">
      <p className={cn("text-sm font-semibold", complete ? "text-status-closed" : "text-ink")}>
        {done} / {total} contrôles renseignés
      </p>
      <div className="mt-1.5 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-line" aria-hidden>
        <div
          className={cn("h-full rounded-full transition-all", complete ? "bg-status-closed" : "bg-brand-teal")}
          style={{ width: `${total ? (done / total) * 100 : 0}%` }}
        />
      </div>
      {nonConforming ? (
        <p className="mt-1 text-xs font-medium text-danger">
          {nonConforming} non-conformité{nonConforming > 1 ? "s" : ""} → {nonConforming} observation{nonConforming > 1 ? "s" : ""} à créer
        </p>
      ) : null}
    </div>
  );
}
