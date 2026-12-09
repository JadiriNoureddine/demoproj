"use client";

import { siteNameOf } from "@/lib/sites/site-store";
import { useState } from "react";
import { createPortal } from "react-dom";
import { ExternalLink, Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent } from "@/components/ui/dialog";
import { ObservationDetailsDialog } from "@/components/observations/observation-details-dialog";
import { ObservationStatus } from "@/components/observations/status-badge";
import { StoredImage } from "@/components/observations/stored-image";
import { DOMAIN_SHORT_LABELS, INSPECTION_RESULT_LABELS } from "@/data/equipment-config";
import { usePrintSlot } from "@/hooks/use-print-slot";
import { useToday } from "@/hooks/use-today";
import { formatDate } from "@/lib/dates";
import { countResults } from "@/lib/equipment/inspection-logic";
import { cn } from "@/lib/utils";
import type { Inspection, InspectionResult, InspectionResultValue } from "@/types/equipment";
import type { Observation } from "@/types/observation";

const RESULT_TONE: Record<InspectionResultValue, "green" | "red" | "slate"> = {
  conforme: "green",
  non_conforme: "red",
  non_applicable: "slate",
};

export function InspectionDetailsDialog({
  inspection,
  observations,
  onOpenChange,
}: {
  inspection: Inspection | null;
  observations: Observation[];
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={!!inspection} onOpenChange={onOpenChange}>
      {inspection ? (
        <DialogContent
          size="xl"
          title={`Inspection ${inspection.id} — ${inspection.equipment.name}`}
          description={`${inspection.equipment.type} · ${inspection.equipment.reference} · ${inspection.equipment.company}`}
        >
          <DetailsBody inspection={inspection} observations={observations} />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

function infoRows(i: Inspection) {
  return [
    ["Équipement", `${i.equipment.name} (${i.equipment.reference})`],
    ["Type", i.equipment.type],
    ["Fabricant / N° châssis", [i.equipment.manufacturer, i.equipment.chassisNumber].filter(Boolean).join(" · ") || "—"],
    ["Société", i.equipment.company],
    ["Chantier", siteNameOf(i.equipment.site)],
    ["Date d'inspection", formatDate(i.inspectionDate)],
    ["Responsable des non-conformités", i.responsible || "—"],
    ["Échéance de correction", formatDate(i.correctionDeadline)],
    ["Modèle de checklist", i.checklistTemplateName],
  ] as const;
}

function DetailsBody({ inspection: i, observations }: { inspection: Inspection; observations: Observation[] }) {
  const today = useToday();
  const [openObservationId, setOpenObservationId] = useState<string | null>(null);
  const counts = countResults(i);
  const byId = new Map(observations.map((o) => [o.id, o]));
  const openObservation = openObservationId ? (byId.get(openObservationId) ?? null) : null;

  return (
    <DialogBody>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="green">{counts.conforme} conformes</Badge>
        <Badge tone="red">{counts.nonConforme} non conformes</Badge>
        <Badge tone="slate">{counts.nonApplicable} non applicables</Badge>
        <Button variant="secondary" size="sm" className="ml-auto" onClick={() => window.print()}>
          <Printer /> Imprimer le rapport
        </Button>
      </div>

      <dl className="mt-5 grid grid-cols-1 gap-x-6 gap-y-4 rounded-xl border border-[#e2ebe5] bg-[#f2f7f5] p-5 sm:grid-cols-2 lg:grid-cols-3">
        {infoRows(i).map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs font-medium text-ink-muted">{label}</dt>
            <dd className="mt-1 text-sm font-semibold break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-ink-muted">
        Constats figés à la date de l&apos;inspection : les corrections sont suivies dans les observations liées.
      </p>

      <ol className="mt-5 divide-y divide-line-soft rounded-xl border border-line">
        {i.results.map((r) => (
          <ResultRow key={r.id} result={r} observation={r.observationId ? byId.get(r.observationId) : undefined} onOpen={setOpenObservationId} />
        ))}
      </ol>

      <InspectionPrintReport inspection={i} observations={byId} printedOn={today} />
      <ObservationDetailsDialog observation={openObservation} onOpenChange={(open) => !open && setOpenObservationId(null)} />
    </DialogBody>
  );
}

function ResultRow({
  result: r,
  observation,
  onOpen,
}: {
  result: InspectionResult;
  observation: Observation | undefined;
  onOpen: (id: string) => void;
}) {
  const nc = r.result === "non_conforme";
  return (
    <li className={cn("p-4", nc && "bg-danger/[0.03]")}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <p className="flex items-start gap-3 text-sm font-semibold">
          <span className="shrink-0 rounded-md bg-[#e5f2ef] px-2 py-0.5 text-xs font-medium text-[#397d73]">
            {String(r.checkpointNumber).padStart(2, "0")}
          </span>
          <span>
            {r.checkpointLabel}
            {r.conditional ? <span className="block text-xs font-normal text-ink-muted italic">Selon équipement / exigences applicables</span> : null}
          </span>
        </p>
        <Badge tone={RESULT_TONE[r.result]} className="sm:ml-4">
          {INSPECTION_RESULT_LABELS[r.result]}
        </Badge>
      </div>
      {nc ? (
        <div className="mt-3 grid gap-4 sm:ml-10 sm:grid-cols-[1fr_200px]">
          <div className="text-sm">
            <p className="leading-relaxed text-ink-soft">{r.description}</p>
            <p className="mt-2 text-xs text-ink-muted">
              {r.domain ? DOMAIN_SHORT_LABELS[r.domain] : "—"} · Priorité {r.priority ?? "—"}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-ink-muted">Observation liée :</span>
              {observation ? (
                <>
                  <button
                    type="button"
                    onClick={() => onOpen(observation.id)}
                    className="inline-flex items-center gap-1 font-mono font-semibold text-brand-teal hover:underline"
                  >
                    {observation.id} <ExternalLink className="size-3" />
                  </button>
                  <ObservationStatus observation={observation} />
                </>
              ) : (
                <span className="font-mono text-ink-faint">{r.observationId ?? "—"} (supprimée)</span>
              )}
            </div>
          </div>
          <div className="aspect-[4/3] overflow-hidden rounded-lg border border-line bg-[#edf3f4]">
            <StoredImage imageRef={r.photoId} alt={`Photo de l'anomalie — contrôle ${r.checkpointNumber}`} />
          </div>
        </div>
      ) : null}
    </li>
  );
}

/** Rapport d'inspection imprimable (voir la feuille de style d'impression). */
function InspectionPrintReport({
  inspection: i,
  observations,
  printedOn,
}: {
  inspection: Inspection;
  observations: Map<string, Observation>;
  printedOn: string;
}) {
  const active = usePrintSlot();
  if (typeof document === "undefined" || !active) return null;
  const counts = countResults(i);
  return createPortal(
    <div className="print-report" aria-hidden>
      <header className="flex items-end justify-between border-b-2 border-[#237343] pb-3">
        <div>
          <p className="text-[26pt] leading-none font-light tracking-[-0.1em] text-[#52615b]">
            G<b className="font-bold text-[#237343]">M</b>C
          </p>
          <p className="mt-1 text-[7pt] tracking-[0.08em] text-[#237343]">LA GÉNÉRALE DES MINES ET CARRIÈRES</p>
        </div>
        <div className="text-right">
          <p className="text-[9pt] font-bold tracking-[0.15em] text-[#687780]">SANTÉ, SÉCURITÉ &amp; ENVIRONNEMENT</p>
          <p className="text-[16pt] font-bold">Rapport d&apos;inspection</p>
          <p className="text-[10pt]">
            {i.id} · imprimé le {formatDate(printedOn)}
          </p>
        </div>
      </header>

      <table className="print-avoid-break mt-4 w-full border-collapse text-[9.5pt]">
        <tbody>
          {Array.from({ length: Math.ceil(infoRows(i).length / 2) }, (_, k) => infoRows(i).slice(k * 2, k * 2 + 2)).map((pair, k) => (
            <tr key={k}>
              {pair.map(([label, value]) => (
                <td key={label} className="w-1/2 border border-[#dce3e7] px-2.5 py-1.5 align-top">
                  <span className="block text-[8pt] text-[#687780]">{label}</span>
                  <span className="font-semibold">{value}</span>
                </td>
              ))}
              {pair.length === 1 ? <td className="border border-[#dce3e7]" /> : null}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-[9.5pt]">
        <strong>Synthèse :</strong> {counts.conforme} conformes · {counts.nonConforme} non conformes · {counts.nonApplicable} non applicables
      </p>

      <table className="mt-3 w-full border-collapse text-[9pt]">
        <thead>
          <tr className="bg-[#e5f0f2]">
            <th className="w-8 border border-[#dce3e7] px-2 py-1 text-left">N°</th>
            <th className="border border-[#dce3e7] px-2 py-1 text-left">Point de contrôle</th>
            <th className="w-28 border border-[#dce3e7] px-2 py-1 text-left">Résultat</th>
            <th className="w-32 border border-[#dce3e7] px-2 py-1 text-left">Observation</th>
          </tr>
        </thead>
        <tbody>
          {i.results.map((r) => {
            const o = r.observationId ? observations.get(r.observationId) : undefined;
            return (
              <tr key={r.id} className="print-avoid-break">
                <td className="border border-[#dce3e7] px-2 py-1 align-top">{String(r.checkpointNumber).padStart(2, "0")}</td>
                <td className="border border-[#dce3e7] px-2 py-1 align-top">
                  {r.checkpointLabel}
                  {r.result === "non_conforme" ? (
                    <span className="mt-0.5 block text-[8.5pt] text-[#9b3b3b]">
                      {r.description} ({r.domain ? DOMAIN_SHORT_LABELS[r.domain] : "—"}, priorité {r.priority})
                    </span>
                  ) : null}
                </td>
                <td className={cn("border border-[#dce3e7] px-2 py-1 align-top font-semibold", r.result === "non_conforme" && "text-[#b23c47]")}>
                  {INSPECTION_RESULT_LABELS[r.result]}
                </td>
                <td className="border border-[#dce3e7] px-2 py-1 align-top">
                  {r.observationId ? `${r.observationId}${o && o.type === "anomalie" ? ` · ${o.status}` : o ? "" : " · supprimée"}` : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {i.results.some((r) => r.result === "non_conforme" && r.photoId) ? (
        <section className="mt-4 grid grid-cols-3 gap-3">
          {i.results
            .filter((r) => r.result === "non_conforme" && r.photoId)
            .map((r) => (
              <figure key={r.id} className="print-avoid-break m-0">
                <div className="flex h-[40mm] items-center justify-center overflow-hidden rounded border border-[#dce3e7] bg-[#f1f5f7]">
                  <StoredImage imageRef={r.photoId} alt={`Contrôle ${r.checkpointNumber}`} className="object-contain" />
                </div>
                <figcaption className="mt-1 text-center text-[8pt]">
                  Contrôle {String(r.checkpointNumber).padStart(2, "0")} · {r.observationId}
                </figcaption>
              </figure>
            ))}
        </section>
      ) : null}

      <section className="print-avoid-break mt-5 grid grid-cols-2 gap-4 text-[9pt]">
        {["Visa de l'inspecteur", "Visa du responsable des non-conformités"].map((label) => (
          <div key={label} className="h-[20mm] rounded border border-[#dce3e7] p-2 text-[#687780]">
            {label}
          </div>
        ))}
      </section>
      <footer className="mt-5 border-t border-[#dce3e7] pt-2 text-[8pt] text-[#687780]">
        GMC · Pilotage HSE — Version de démonstration · données fictives · checklist non réglementaire, ne certifie pas la conformité.
      </footer>
    </div>,
    document.body,
  );
}
