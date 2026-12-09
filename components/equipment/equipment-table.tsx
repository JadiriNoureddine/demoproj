"use client";

import { SiteName } from "@/components/sites/site-name";
import { Archive, ArchiveRestore, CalendarClock, ClipboardCheck, FileText, Pencil, Trash2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DocumentStatusCard } from "@/components/equipment/document-status-card";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABELS } from "@/data/equipment-config";
import { formatDate } from "@/lib/dates";
import { documentsByType } from "@/lib/equipment/documents";
import { frequencyLabel, inspectionDelay, isInspectionOverdue } from "@/lib/equipment/schedule";
import { pluralize, cn } from "@/lib/utils";
import type { DocumentType, Equipment, EquipmentDocument } from "@/types/equipment";

export interface EquipmentRowActions {
  onDocuments: (e: Equipment) => void;
  onDocument: (e: Equipment, type: DocumentType) => void;
  onEdit: (e: Equipment) => void;
  onDelete: (e: Equipment) => void;
  onRestore: (e: Equipment) => void;
  onInspect: (e: Equipment) => void;
  onAnomalies: (e: Equipment) => void;
}

const COLUMNS = ["Fabricant", "N° châssis", "Société", ...DOCUMENT_TYPES.map((t) => DOCUMENT_TYPE_LABELS[t])];

/** Planning des matériels : tableau défilant horizontalement, première colonne fixe. */
export function EquipmentTable({
  equipment,
  documents,
  openAnomalies,
  today,
  actions,
}: {
  equipment: Equipment[];
  documents: EquipmentDocument[];
  /** Nombre d'anomalies non résolues par matériel (calculé depuis les observations). */
  openAnomalies: Map<string, number>;
  today: string;
  actions: EquipmentRowActions;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1680px] border-separate border-spacing-0 text-left">
        <thead>
          <tr className="text-xs font-semibold text-ink-soft">
            <th scope="col" className="sticky left-0 z-20 w-[190px] min-w-[190px] sm:w-[250px] sm:min-w-[250px] bg-[#e5f0f2] px-4 py-4 shadow-[2px_0_4px_rgb(0_0_0/0.04)]">
              Équipement
            </th>
            {COLUMNS.map((c) => (
              <th key={c} scope="col" className="bg-[#e5f0f2] px-3 py-4 align-top">
                {c}
              </th>
            ))}
            <th scope="col" className="bg-[#e5f0f2] px-3 py-4">
              Inspecter
            </th>
          </tr>
        </thead>
        <tbody>
          {equipment.map((e) => {
            const docs = documentsByType(documents, e.id);
            const anomalies = openAnomalies.get(e.id) ?? 0;
            const overdue = isInspectionOverdue(e, today);
            const delay = inspectionDelay(e, today);
            return (
              <tr key={e.id} className={cn("group", e.archived && "opacity-70")}>
                <td className="sticky left-0 z-10 w-[190px] min-w-[190px] sm:w-[250px] sm:min-w-[250px] border-b border-line-soft bg-white px-4 py-4 align-top shadow-[2px_0_4px_rgb(0_0_0/0.04)] group-hover:bg-[#fbfcfc]">
                  <p className="font-bold text-ink">{e.name}</p>
                  <p className="mt-1 text-xs text-ink-muted">
                    <span className="font-mono">{e.reference}</span> · {e.type}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted"><SiteName id={e.site} /></p>
                  {e.archived ? (
                    <Badge tone="slate" className="mt-2">
                      <Archive /> Archivé
                    </Badge>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => actions.onAnomalies(e)}
                    className={cn(
                      "mt-2 inline-flex items-center gap-1.5 rounded text-xs font-semibold hover:underline",
                      anomalies ? "text-danger" : "text-status-closed",
                    )}
                  >
                    <TriangleAlert className="size-3.5" />
                    {anomalies ? pluralize(anomalies, "anomalie à traiter", "anomalies à traiter") : "Aucune anomalie ouverte"}
                  </button>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold">
                    <button type="button" className="inline-flex items-center gap-1 text-brand-teal hover:underline" onClick={() => actions.onDocuments(e)}>
                      <FileText className="size-3.5" /> Documents et échéances
                    </button>
                    <button type="button" className="inline-flex items-center gap-1 text-brand-teal hover:underline" onClick={() => actions.onEdit(e)}>
                      <Pencil className="size-3.5" /> Modifier
                    </button>
                    {e.archived ? (
                      <button type="button" className="inline-flex items-center gap-1 text-brand-teal hover:underline" onClick={() => actions.onRestore(e)}>
                        <ArchiveRestore className="size-3.5" /> Restaurer
                      </button>
                    ) : (
                      <button type="button" className="inline-flex items-center gap-1 text-danger hover:underline" onClick={() => actions.onDelete(e)}>
                        <Trash2 className="size-3.5" /> Supprimer
                      </button>
                    )}
                  </div>
                </td>
                <td className="border-b border-line-soft px-3 py-4 align-top text-sm">{e.manufacturer || <span className="text-ink-faint">—</span>}</td>
                <td className="border-b border-line-soft px-3 py-4 align-top font-mono text-sm">{e.chassisNumber || <span className="font-sans text-ink-faint">—</span>}</td>
                <td className="border-b border-line-soft px-3 py-4 align-top text-sm">{e.company}</td>
                {DOCUMENT_TYPES.map((type) => (
                  <td key={type} className="border-b border-line-soft px-2 py-4 align-top">
                    <DocumentStatusCard
                      document={docs[type]}
                      today={today}
                      label={`${DOCUMENT_TYPE_LABELS[type]} — ${e.reference}`}
                      onClick={() => actions.onDocument(e, type)}
                    />
                  </td>
                ))}
                <td className="min-w-[170px] border-b border-line-soft px-3 py-4 align-top">
                  <Button size="sm" onClick={() => actions.onInspect(e)} disabled={e.archived}>
                    <ClipboardCheck /> Inspecter
                  </Button>
                  <p className={cn("mt-2 inline-flex items-center gap-1 text-xs", overdue ? "font-semibold text-danger" : "text-ink-muted")}>
                    {overdue ? <CalendarClock className="size-3.5" /> : null}
                    Prévue : {formatDate(e.nextInspectionDate)}
                  </p>
                  {overdue ? <p className="text-xs font-semibold text-danger">En retard de {pluralize(delay, "jour", "jours")}</p> : null}
                  <p className="mt-0.5 text-xs text-ink-muted">{frequencyLabel(e.inspectionFrequency)}</p>
                  {e.lastInspectionDate ? (
                    <p className="mt-0.5 text-xs text-ink-faint">Dernière : {formatDate(e.lastInspectionDate)}</p>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
