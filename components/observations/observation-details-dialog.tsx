"use client";

import { siteNameOf } from "@/lib/sites/site-store";
import { useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  ClipboardCheck,
  CircleCheck,
  Pencil,
  Printer,
  ThumbsUp,
  Trash2,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Dialog, DialogBody, DialogContent } from "@/components/ui/dialog";
import { CloseDialog } from "@/components/observations/close-dialog";
import { CorrectionDialog } from "@/components/observations/correction-dialog";
import { detailFields } from "@/components/observations/observation-fields";
import { ObservationFormDialog } from "@/components/observations/observation-form-dialog";
import { PrintReport } from "@/components/observations/print-report";
import { ObservationStatus, PriorityBadge, TypeLabel } from "@/components/observations/status-badge";
import { StoredImage } from "@/components/observations/stored-image";
import { useToday } from "@/hooks/use-today";
import { formatDate } from "@/lib/dates";
import { removeObservation } from "@/lib/observation-actions";
import { isOverdue } from "@/lib/observation-utils";
import { cn } from "@/lib/utils";
import type { Observation } from "@/types/observation";

type SubDialog = "edit" | "correction" | "close" | "delete" | null;

export function ObservationDetailsDialog({
  observation,
  onOpenChange,
}: {
  /** Observation affichée ; null ferme la fenêtre. */
  observation: Observation | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={!!observation} onOpenChange={onOpenChange}>
      {observation ? (
        <DialogContent
          size="xl"
          title={`Observation ${observation.id}`}
          description={`${siteNameOf(observation.site)} · ${observation.zone}`}
        >
          <DetailsBody observation={observation} onClose={() => onOpenChange(false)} />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

function DetailsBody({ observation: o, onClose }: { observation: Observation; onClose: () => void }) {
  const today = useToday();
  const [sub, setSub] = useState<SubDialog>(null);
  const anomaly = o.type === "anomalie" ? o : null;
  const closed = anomaly?.status === "Clôturée";
  const overdue = isOverdue(o, today);
  const fields = detailFields(o).filter((f) => !["Référence", "Type", "Statut", "Source", "Équipement"].includes(f.label));

  async function confirmDelete() {
    try {
      await removeObservation(o);
      toast.success("Observation supprimée", { description: o.id });
      onClose();
    } catch (error) {
      toast.error("Suppression impossible", {
        description: error instanceof Error ? error.message : "Une erreur inattendue est survenue.",
      });
    }
  }

  return (
    <DialogBody>
      <div className="flex flex-wrap items-center gap-2">
        <ObservationStatus observation={o} />
        <Badge tone="slate">{o.domain}</Badge>
        <TypeLabel type={o.type} className="ml-1" />
        {anomaly ? <PriorityBadge priority={anomaly.priority} /> : null}
        {overdue ? (
          <Badge tone="red">
            <CalendarClock /> Échéance dépassée
          </Badge>
        ) : null}
      </div>

      <h3 className="mt-4 text-lg leading-snug font-bold text-ink sm:text-xl">{o.description}</h3>

      {o.source ? (
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-brand-teal/20 bg-brand-teal/5 px-4 py-3 text-sm">
          <ClipboardCheck className="size-4 shrink-0 text-brand-teal" />
          <span>
            Source : <strong>Inspection {o.source.inspectionId}</strong> · Équipement{" "}
            <strong>
              {o.source.equipmentReference} — {o.source.equipmentName}
            </strong>{" "}
            · Contrôle <span className="font-mono">{o.source.checkpointId}</span>
          </span>
          <Link href="/equipements" className="font-semibold text-brand-teal hover:underline sm:ml-auto">
            Voir l&apos;équipement
          </Link>
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={() => setSub("edit")}>
          <Pencil /> Modifier
        </Button>
        <Button variant="secondary" size="sm" onClick={() => window.print()}>
          <Printer /> Imprimer
        </Button>
        {anomaly ? (
          <>
            <Button variant="secondary" size="sm" onClick={() => setSub("correction")}>
              <Wrench /> {anomaly.correction ? "Modifier la correction" : "Ajouter une correction"}
            </Button>
            <Button
              variant="success"
              size="sm"
              onClick={() => setSub("close")}
              disabled={closed}
              title={closed ? "Observation déjà clôturée" : undefined}
            >
              <CircleCheck /> {closed ? "Clôturée" : "Clôturer"}
            </Button>
          </>
        ) : null}
        <Button variant="destructive-outline" size="sm" onClick={() => setSub("delete")} className="sm:ml-auto">
          <Trash2 /> Supprimer
        </Button>
      </div>

      <dl className="mt-6 grid grid-cols-1 gap-x-6 gap-y-4 rounded-xl border border-[#e2ebe5] bg-[#f2f7f5] p-5 sm:grid-cols-2 lg:grid-cols-3">
        {fields.map((f) => (
          <div key={f.label} className="min-w-0">
            <dt className="text-xs font-medium text-ink-muted">{f.label}</dt>
            <dd
              className={cn(
                "mt-1 text-sm font-semibold break-words text-ink",
                f.value === "Sans objet" && "font-normal text-ink-faint",
                f.label === "Clôture prévue" && overdue && "text-danger",
              )}
            >
              {f.value}
            </dd>
          </div>
        ))}
      </dl>

      {anomaly ? (
        <section className="mt-5 rounded-xl border border-line p-5">
          <h4 className="flex items-center gap-2 text-sm font-bold">
            <Wrench className="size-4 text-brand-teal" /> Action corrective
          </h4>
          {anomaly.correction ? (
            <>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{anomaly.correction.description}</p>
              <p className="mt-2 text-xs text-ink-muted">Enregistrée le {formatDate(anomaly.correction.recordedAt)}</p>
            </>
          ) : (
            <p className="mt-2 text-sm text-ink-muted">
              Aucune action corrective enregistrée.{" "}
              <button type="button" className="font-semibold text-brand-teal hover:underline" onClick={() => setSub("correction")}>
                Ajouter une correction
              </button>
            </p>
          )}
        </section>
      ) : (
        <p className="mt-5 flex items-center gap-2 rounded-xl border border-safety-line bg-safety-bg px-5 py-4 text-sm text-brand-green">
          <ThumbsUp className="size-4 shrink-0" />
          Bonne pratique : aucune action corrective n&apos;est requise.
        </p>
      )}

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {[
          { title: "Avant / constat", ref: o.photoId, empty: "Photo du constat non fournie" },
          {
            title: "Après / correction",
            ref: anomaly?.correction?.photoId ?? null,
            empty: anomaly ? "Photo de correction non fournie" : "Sans objet pour une bonne pratique",
          },
        ].map((panel) => (
          <figure key={panel.title} className="overflow-hidden rounded-xl border border-line bg-[#edf3f4]">
            <div className="aspect-[4/3] w-full">
              <StoredImage imageRef={panel.ref} alt={`${panel.title} — ${o.id}`} emptyLabel={panel.empty} />
            </div>
            <figcaption className="border-t border-line bg-white px-4 py-2.5 text-sm font-semibold text-ink-soft">
              {panel.title}
            </figcaption>
          </figure>
        ))}
      </div>

      <PrintReport observation={o} printedOn={today} />

      <ObservationFormDialog open={sub === "edit"} onOpenChange={(v) => setSub(v ? "edit" : null)} observation={o} />
      {anomaly ? (
        <>
          <CorrectionDialog
            open={sub === "correction"}
            onOpenChange={(v) => setSub(v ? "correction" : null)}
            observation={anomaly}
          />
          <CloseDialog
            open={sub === "close"}
            onOpenChange={(v) => setSub(v ? "close" : null)}
            observation={anomaly}
            onAddCorrection={() => setSub("correction")}
          />
        </>
      ) : null}
      <ConfirmDialog
        open={sub === "delete"}
        onOpenChange={(v) => setSub(v ? "delete" : null)}
        title="Supprimer cette observation ?"
        description={
          <>
            L&apos;observation <strong>{o.id}</strong> et ses photos seront définitivement supprimées de ce navigateur. Cette
            action est irréversible.
          </>
        }
        confirmLabel="Supprimer définitivement"
        onConfirm={confirmDelete}
      />
    </DialogBody>
  );
}
