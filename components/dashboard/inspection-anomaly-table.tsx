"use client";

import { Archive, CircleSlash } from "lucide-react";
import { StatusBadge } from "@/components/observations/status-badge";
import { formatDate } from "@/lib/dates";
import type { InspectionAnomalyRow } from "@/lib/dashboard/observations";
import { cn } from "@/lib/utils";

export function InspectionAnomalyTable({ rows, today, onOpen }: { rows: InspectionAnomalyRow[]; today: string; onOpen: (id: string) => void }) {
  if (rows.length === 0) {
    return (
      <div className="flex min-h-[200px] items-center justify-center rounded-xl border border-dashed border-line bg-white p-6 text-center text-sm text-ink-muted">
        Aucune anomalie détectée en inspection pour ces filtres.
      </div>
    );
  }
  return (
    <div className="min-w-0 overflow-x-auto rounded-xl border border-line bg-white">
      <table className="w-full min-w-[620px] text-left text-[13px]">
        <caption className="sr-only">Anomalies détectées en inspection — cliquer sur une ligne pour ouvrir l&apos;observation</caption>
        <thead>
          <tr className="border-b border-line bg-surface-subtle text-ink-muted">
            <th scope="col" className="px-3 py-2.5 font-semibold">Matériel / anomalie</th>
            <th scope="col" className="px-3 py-2.5 font-semibold">Responsable</th>
            <th scope="col" className="px-3 py-2.5 font-semibold">Échéance</th>
            <th scope="col" className="px-3 py-2.5 font-semibold">État</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const overdue = r.bucket !== "Clôturée" && !!r.dueDate && !!today && r.dueDate < today;
            return (
              <tr key={r.observation.id} onClick={() => onOpen(r.observation.id)} className="cursor-pointer border-b border-line-soft align-top last:border-0 hover:bg-surface-subtle">
                <td className="px-3 py-2.5">
                  <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(r.observation.id); }}
                    className="text-left font-semibold text-ink hover:underline focus-visible:ring-[3px] focus-visible:ring-brand-teal/30 focus-visible:outline-none"
                    aria-label={`Ouvrir l'observation ${r.observation.id} : ${r.equipmentName}`}>
                    {r.equipmentName} <span className="font-medium text-ink-muted">· {r.equipmentReference}</span>
                  </button>
                  {r.equipmentState !== "active" ? (
                    <span className="ml-2 inline-flex items-center gap-1 rounded bg-surface-muted px-1.5 py-0.5 text-[11px] font-semibold text-ink-muted">
                      {r.equipmentState === "archived" ? <Archive className="size-3" aria-hidden /> : <CircleSlash className="size-3" aria-hidden />}
                      {r.equipmentState === "archived" ? "Archivé" : "Matériel supprimé"}
                    </span>
                  ) : null}
                  <p className="mt-0.5 line-clamp-2 max-w-[42ch] text-ink-soft">{r.description}</p>
                  <p className="text-[11px] text-ink-faint">{r.observation.id}</p>
                </td>
                <td className="px-3 py-2.5">{r.responsible || <span className="text-ink-faint">Non affecté</span>}</td>
                <td className={cn("px-3 py-2.5 whitespace-nowrap tabular-nums", overdue && "font-semibold text-danger")}>
                  {formatDate(r.dueDate, "Non définie")}
                  {overdue ? <span className="block text-[11px]">En retard</span> : null}
                </td>
                <td className="px-3 py-2.5"><StatusBadge status={r.status} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
