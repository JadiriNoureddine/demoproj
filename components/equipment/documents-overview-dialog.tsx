"use client";

import { siteNameOf } from "@/lib/sites/site-store";
import { Dialog, DialogBody, DialogContent } from "@/components/ui/dialog";
import { DocumentStatusCard } from "@/components/equipment/document-status-card";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABELS } from "@/data/equipment-config";
import { documentsByType } from "@/lib/equipment/documents";
import type { DocumentType, Equipment, EquipmentDocument } from "@/types/equipment";

/** Vue « Documents et échéances » d'un matériel : les 7 documents et leur statut. */
export function DocumentsOverviewDialog({
  equipment,
  documents,
  today,
  onOpenChange,
  onOpenDocument,
}: {
  equipment: Equipment | null;
  documents: EquipmentDocument[];
  today: string;
  onOpenChange: (open: boolean) => void;
  onOpenDocument: (equipment: Equipment, type: DocumentType) => void;
}) {
  const docs = equipment ? documentsByType(documents, equipment.id) : {};
  return (
    <Dialog open={!!equipment} onOpenChange={onOpenChange}>
      {equipment ? (
        <DialogContent size="md" title={`Documents et échéances — ${equipment.name}`} description={`${equipment.reference} · ${equipment.company} · ${siteNameOf(equipment.site)}`}>
          <DialogBody>
            <ul className="divide-y divide-line-soft">
              {DOCUMENT_TYPES.map((type) => (
                <li key={type} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold">{DOCUMENT_TYPE_LABELS[type]}</p>
                    <p className="text-xs text-ink-muted">{docs[type]?.reference || "Aucune référence"}</p>
                  </div>
                  <DocumentStatusCard
                    document={docs[type]}
                    today={today}
                    label={DOCUMENT_TYPE_LABELS[type]}
                    onClick={() => onOpenDocument(equipment, type)}
                    className="sm:w-56"
                  />
                </li>
              ))}
            </ul>
          </DialogBody>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
