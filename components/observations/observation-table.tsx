"use client";

import { SiteName } from "@/components/sites/site-name";
import { CalendarClock, ChevronRight, ClipboardCheck } from "lucide-react";
import { ObservationStatus, TypeLabel } from "@/components/observations/status-badge";
import { formatDate } from "@/lib/dates";
import { isOverdue, responsibleLabel } from "@/lib/observation-utils";
import { cn } from "@/lib/utils";
import { UNASSIGNED_LABEL } from "@/data/config";
import type { Observation } from "@/types/observation";

function Meta({ o }: { o: Observation }) {
  return (
    <p className="mt-1.5 text-xs text-ink-muted">
      <span className="font-mono">{o.id}</span> · {formatDate(o.date)} · {o.category}
      {o.source ? (
        <span className="ml-1.5 inline-flex items-center gap-1 rounded bg-brand-teal/10 px-1.5 py-0.5 align-middle text-[11px] font-semibold text-brand-teal">
          <ClipboardCheck className="size-3" aria-hidden /> Inspection {o.source.equipmentReference}
        </span>
      ) : null}
    </p>
  );
}

function Due({ o, today }: { o: Observation; today: string }) {
  if (o.type !== "anomalie") return <span className="text-ink-faint">—</span>;
  const overdue = isOverdue(o, today);
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap", overdue && "font-semibold text-danger")}>
      {overdue ? <CalendarClock className="size-3.5" aria-label="Échéance dépassée" /> : null}
      {formatDate(o.dueDate)}
    </span>
  );
}

function Responsible({ o }: { o: Observation }) {
  const label = responsibleLabel(o);
  const [name, role] = label.split(" — ");
  if (label === UNASSIGNED_LABEL) return <span className="text-sm text-ink-faint italic">{label}</span>;
  if (label === "—") return <span className="text-ink-faint">—</span>;
  return (
    <span className="text-sm">
      <span className="block font-medium text-ink">{name}</span>
      {role ? <span className="block text-xs text-ink-muted">{role}</span> : null}
    </span>
  );
}

export function ObservationTable({
  observations,
  today,
  onOpen,
}: {
  observations: Observation[];
  today: string;
  onOpen: (o: Observation) => void;
}) {
  const keyOpen = (o: Observation) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpen(o);
    }
  };

  return (
    <>
      {/* Tableau : tablette et ordinateur */}
      <div className="hidden overflow-x-auto rounded-xl border border-line bg-white shadow-card md:block">
        <table className="w-full min-w-[820px] border-collapse text-left">
          <thead>
            <tr className="bg-surface-subtle text-xs font-semibold text-ink-muted">
              <th scope="col" className="px-4 py-3.5">Observation</th>
              <th scope="col" className="px-4 py-3.5">Chantier / zone</th>
              <th scope="col" className="px-4 py-3.5">Responsable</th>
              <th scope="col" className="px-4 py-3.5">Échéance</th>
              <th scope="col" className="px-4 py-3.5">Statut</th>
              <th scope="col" className="w-10 px-4 py-3.5">
                <span className="sr-only">Détails</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {observations.map((o) => (
              <tr
                key={o.id}
                tabIndex={0}
                onClick={() => onOpen(o)}
                onKeyDown={keyOpen(o)}
                aria-label={`Ouvrir l'observation ${o.id}`}
                className={cn(
                  "group cursor-pointer border-t border-line-soft align-middle transition-colors outline-none hover:bg-[#f6faf9] focus-visible:bg-[#f6faf9] focus-visible:ring-2 focus-visible:ring-brand-teal/40 focus-visible:ring-inset",
                  o.type === "bonne_pratique" && "shadow-[inset_3px_0_0_var(--color-status-closed)]",
                )}
              >
                <td className="max-w-[420px] px-4 py-4">
                  <TypeLabel type={o.type} />
                  <p className="mt-1 line-clamp-2 text-[15px] font-semibold text-ink">{o.description}</p>
                  <Meta o={o} />
                </td>
                <td className="px-4 py-4 text-sm">
                  <span className="block text-ink"><SiteName id={o.site} /></span>
                  <span className="mt-1 block text-xs text-ink-muted">{o.zone}</span>
                </td>
                <td className="px-4 py-4">
                  <Responsible o={o} />
                </td>
                <td className="px-4 py-4 text-sm">
                  <Due o={o} today={today} />
                </td>
                <td className="px-4 py-4">
                  <ObservationStatus observation={o} />
                </td>
                <td className="px-4 py-4 text-ink-faint">
                  <ChevronRight className="size-5 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-teal" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Cartes : mobile */}
      <ul className="space-y-3 md:hidden">
        {observations.map((o) => (
          <li key={o.id}>
            <button
              type="button"
              onClick={() => onOpen(o)}
              className={cn(
                "w-full rounded-xl border border-line bg-white p-4 text-left shadow-card transition-colors active:bg-[#f6faf9]",
                o.type === "bonne_pratique" && "border-l-4 border-l-status-closed",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <TypeLabel type={o.type} />
                <ObservationStatus observation={o} />
              </div>
              <p className="mt-2 line-clamp-3 font-semibold text-ink">{o.description}</p>
              <Meta o={o} />
              <div className="mt-3 grid grid-cols-2 gap-3 border-t border-line-soft pt-3 text-xs">
                <div>
                  <p className="text-ink-muted">Chantier / zone</p>
                  <p className="mt-0.5 font-medium text-ink"><SiteName id={o.site} /></p>
                  <p className="text-ink-muted">{o.zone}</p>
                </div>
                <div>
                  <p className="text-ink-muted">Échéance</p>
                  <p className="mt-0.5">
                    <Due o={o} today={today} />
                  </p>
                  {o.type === "anomalie" ? (
                    <p className="mt-1 truncate text-ink-muted">{responsibleLabel(o).split(" — ")[0]}</p>
                  ) : null}
                </div>
              </div>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
