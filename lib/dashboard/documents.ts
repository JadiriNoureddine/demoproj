/**
 * Synthèse des documents des équipements (v1.3.0) : statut courant (date du jour) de chaque
 * emplacement de document configuré des matériels actifs du chantier choisi. Les matériels
 * archivés sont exclus ; le calcul réutilise `documentStatus`.
 */
import { DOCUMENT_TYPES } from "@/data/equipment-config";
import { documentStatus, documentsByType } from "@/lib/equipment/documents";
import type { DocumentTone, Equipment, EquipmentDocument } from "@/types/equipment";
import type { Site } from "@/types/observation";

export interface DocumentSummary {
  counts: Record<DocumentTone, number>;
  total: number;
  equipmentCount: number;
}

export function documentSummary(equipment: Equipment[], docs: EquipmentDocument[], site: Site | "", today: string): DocumentSummary {
  const counts: Record<DocumentTone, number> = { green: 0, orange: 0, red: 0, grey: 0 };
  const active = equipment.filter((e) => !e.archived && (!site || e.site === site));
  for (const e of active) {
    const byType = documentsByType(docs, e.id);
    for (const type of DOCUMENT_TYPES) counts[documentStatus(byType[type], today).tone] += 1;
  }
  return { counts, total: active.length * DOCUMENT_TYPES.length, equipmentCount: active.length };
}
