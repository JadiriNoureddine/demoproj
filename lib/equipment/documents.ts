import { DOCUMENT_TYPES, DOCUMENT_WARNING_DAYS } from "@/data/equipment-config";
import { diffCalendarDays, formatDate } from "@/lib/dates";
import type { DocumentStatus, DocumentTone, DocumentType, Equipment, EquipmentDocument } from "@/types/equipment";

/**
 * Statut affiché d'un document, calculé en jours calendaires :
 * - vert : valide à plus de 10 jours, ou sans échéance ;
 * - orange : échéance dans 0 à 10 jours ;
 * - rouge : expiré ou explicitement manquant ;
 * - gris : non applicable, ou non renseigné (aucune date n'est inventée).
 */
export function documentStatus(doc: EquipmentDocument | undefined, today: string): DocumentStatus {
  if (!doc) return { tone: "grey", label: "À renseigner", daysRemaining: null };
  switch (doc.state) {
    case "non_applicable":
      return { tone: "grey", label: "Non applicable", daysRemaining: null };
    case "manquant":
      return { tone: "red", label: "Manquant", daysRemaining: null };
    case "sans_echeance":
      return { tone: "green", label: "Sans échéance", daysRemaining: null };
    case "avec_echeance": {
      if (!doc.expirationDate || !today) return { tone: "grey", label: "À renseigner", daysRemaining: null };
      const days = diffCalendarDays(today, doc.expirationDate);
      if (days < 0) return { tone: "red", label: "Expiré", daysRemaining: days };
      if (days <= DOCUMENT_WARNING_DAYS) return { tone: "orange", label: "Échéance proche", daysRemaining: days };
      return { tone: "green", label: "Valide", daysRemaining: days };
    }
    default:
      return { tone: "grey", label: "À renseigner", daysRemaining: null };
  }
}

/** Texte secondaire d'une case document (date d'échéance, jours restants). */
export function documentStatusDetail(doc: EquipmentDocument | undefined, status: DocumentStatus): string | null {
  if (!doc || doc.state !== "avec_echeance" || !doc.expirationDate) return null;
  const date = formatDate(doc.expirationDate);
  const d = status.daysRemaining;
  if (d === null) return date;
  if (d < 0) return `${date} · depuis ${-d} j`;
  if (d === 0) return `${date} · aujourd'hui`;
  if (d <= 10) return `${date} · dans ${d} j`;
  return date;
}

export const DOCUMENT_TONE_LABELS: Record<DocumentTone, string> = {
  green: "Valide",
  orange: "Échéance sous 10 jours",
  red: "Expiré ou manquant",
  grey: "Non applicable / à renseigner",
};

/** Index des documents d'un matériel par type. */
export function documentsByType(docs: EquipmentDocument[], equipmentId: string): Partial<Record<DocumentType, EquipmentDocument>> {
  const map: Partial<Record<DocumentType, EquipmentDocument>> = {};
  for (const d of docs) if (d.equipmentId === equipmentId) map[d.documentType] = d;
  return map;
}

/** Un matériel correspond au filtre « Documents » s'il a au moins un document de cette couleur. */
export function equipmentMatchesDocumentFilter(
  equipment: Equipment,
  docs: EquipmentDocument[],
  tone: DocumentTone | "",
  today: string,
): boolean {
  if (!tone) return true;
  const byType = documentsByType(docs, equipment.id);
  return DOCUMENT_TYPES.some((type) => documentStatus(byType[type], today).tone === tone);
}
