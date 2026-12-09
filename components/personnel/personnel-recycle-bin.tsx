"use client";

import { SiteName } from "@/components/sites/site-name";
import { ArchiveRestore, Trash } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate, localDateOf } from "@/lib/dates";
import { fullName } from "@/lib/personnel/personnel-logic";
import { pluralize } from "@/lib/utils";
import type { Person } from "@/types/personnel";

/** Corbeille : fiches supprimées (réversible), avec leurs rubriques et justificatifs. */
export function PersonnelRecycleBin({
  people,
  attachmentCounts,
  onRestore,
}: {
  people: Person[];
  /** Nombre de justificatifs conservés par personne. */
  attachmentCounts: Map<string, number>;
  onRestore: (person: Person) => void;
}) {
  return (
    <section className="mt-6 rounded-[15px] border border-[#e8ecee] bg-white p-5 shadow-card sm:p-6" aria-labelledby="per-trash-title">
      <h2 id="per-trash-title" className="flex items-center gap-2 text-lg font-bold">
        <Trash className="size-5 text-ink-muted" /> Corbeille du personnel
      </h2>
      <p className="mt-1 text-sm text-ink-muted">Les fiches supprimées et leurs justificatifs peuvent être restaurés.</p>
      {people.length === 0 ? (
        <p className="mt-4 border-t border-line-soft pt-4 text-sm text-ink-muted">La corbeille est vide.</p>
      ) : (
        <ul className="mt-4" aria-label="Fiches dans la corbeille">
          {people.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft py-3" data-trash={p.id}>
              <div className="min-w-0">
                <p className="font-bold">{fullName(p)}</p>
                <p className="text-sm text-ink-muted">
                  {p.jobTitle} · {p.company} · <SiteName id={p.siteId} />
                </p>
                <p className="text-xs text-ink-faint">
                  Supprimée le {formatDate(localDateOf(p.deletedAt))} · CIN {p.cin} · 24 rubriques et{" "}
                  {pluralize(attachmentCounts.get(p.id) ?? 0, "justificatif conservé", "justificatifs conservés")}
                </p>
              </div>
              <Button variant="secondary" onClick={() => onRestore(p)} aria-label={`Restaurer ${fullName(p)}`}>
                <ArchiveRestore /> Restaurer
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
