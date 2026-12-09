"use client";

import { siteNameOf } from "@/lib/sites/site-store";
import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Dialog, DialogBody, DialogContent } from "@/components/ui/dialog";
import { ObservationDetailsDialog } from "@/components/observations/observation-details-dialog";
import { ObservationStatus } from "@/components/observations/status-badge";
import { formatDate } from "@/lib/dates";
import { linkedObservations } from "@/lib/equipment/inspection-logic";
import type { Equipment } from "@/types/equipment";
import type { Observation } from "@/types/observation";

/** Observations liées à un matériel (ouvertes d'abord), consultables et modifiables. */
export function LinkedObservationsDialog({
  equipment,
  observations,
  onOpenChange,
}: {
  equipment: Equipment | null;
  observations: Observation[];
  onOpenChange: (open: boolean) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const linked = equipment
    ? linkedObservations(observations, equipment.id).sort((a, b) => {
        const closedA = a.type === "anomalie" && a.status === "Clôturée" ? 1 : 0;
        const closedB = b.type === "anomalie" && b.status === "Clôturée" ? 1 : 0;
        return closedA - closedB || b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
      })
    : [];
  const selected = openId ? (observations.find((o) => o.id === openId) ?? null) : null;

  return (
    <Dialog
      open={!!equipment}
      onOpenChange={(open) => {
        if (!open) setOpenId(null);
        onOpenChange(open);
      }}
    >
      {equipment ? (
        <DialogContent size="md" title={`Anomalies liées — ${equipment.reference}`} description={`${equipment.name} · ${siteNameOf(equipment.site)}`}>
          <DialogBody>
            {linked.length === 0 ? (
              <p className="py-6 text-center text-sm text-ink-muted">
                Aucune observation n&apos;est liée à ce matériel. Les non-conformités relevées lors des inspections apparaîtront ici.
              </p>
            ) : (
              <ul className="divide-y divide-line-soft">
                {linked.map((o) => (
                  <li key={o.id}>
                    <button
                      type="button"
                      onClick={() => setOpenId(o.id)}
                      className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left hover:bg-surface-muted"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{o.description}</span>
                        <span className="mt-0.5 block text-xs text-ink-muted">
                          <span className="font-mono">{o.id}</span> · {formatDate(o.date)} · {o.source?.inspectionId}
                        </span>
                      </span>
                      <ObservationStatus observation={o} />
                      <ChevronRight className="size-4 text-ink-faint" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/observations" className="mt-4 inline-block text-sm font-semibold text-brand-teal hover:underline">
              Ouvrir le module Observations
            </Link>
          </DialogBody>
          <ObservationDetailsDialog observation={selected} onOpenChange={(open) => !open && setOpenId(null)} />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
