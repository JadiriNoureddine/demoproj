/**
 * Échéances d'inspection planifiées (v1.3.0) — logique pure.
 *
 * - Chaque date prévue est enregistrée comme une échéance (« prevue »).
 * - Une inspection réalise explicitement l'échéance ouverte la plus ancienne du matériel :
 *   l'échéance reçoit l'identifiant de l'inspection et l'inspection celui de l'échéance.
 *   Sans échéance ouverte, l'inspection est « hors planning » et n'est pas comptée comme réalisée.
 * - Après une inspection, la prochaine échéance (dernière inspection + fréquence) est enregistrée.
 * - Aucune échéance passée n'est reconstituée : la mise à niveau n'enregistre que l'échéance courante.
 */
import { randomId } from "@/lib/utils";
import type { Equipment, InspectionOccurrence } from "@/types/equipment";

export function newOccurrence(
  equipment: Pick<Equipment, "id" | "site">,
  dueDate: string,
  now: string,
  origin: InspectionOccurrence["origin"] = "planning",
  id = `occ-${randomId()}`,
): InspectionOccurrence {
  return { id, equipmentId: equipment.id, site: equipment.site, dueDate, status: "prevue", inspectionId: null, origin, createdAt: now, updatedAt: now };
}

/** Échéances ouvertes d'un matériel, de la plus ancienne à la plus récente. */
export function openOccurrences(list: InspectionOccurrence[], equipmentId: string): InspectionOccurrence[] {
  return list.filter((o) => o.equipmentId === equipmentId && o.status === "prevue").sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

/**
 * Relie une inspection à l'échéance ouverte la plus ancienne et enregistre la suivante.
 * Retourne la liste mise à jour et l'identifiant de l'échéance réalisée (ou `null`).
 */
export function recordInspection(
  list: InspectionOccurrence[],
  updated: Pick<Equipment, "id" | "site" | "nextInspectionDate" | "archived">,
  inspectionId: string,
  now: string,
): { occurrences: InspectionOccurrence[]; occurrenceId: string | null } {
  const target = openOccurrences(list, updated.id)[0];
  let next = list.map((o) => (o.id === target?.id ? { ...o, status: "realisee" as const, inspectionId, updatedAt: now } : o));
  if (!updated.archived && openOccurrences(next, updated.id).length === 0) {
    next = [...next, newOccurrence(updated, updated.nextInspectionDate, now)];
  }
  return { occurrences: next, occurrenceId: target?.id ?? null };
}

/**
 * Après une modification du matériel (fréquence, première date, chantier) : l'échéance ouverte
 * suit la nouvelle date prévue. Les échéances réalisées ne changent jamais.
 */
export function reschedule(list: InspectionOccurrence[], equipment: Equipment, now: string): InspectionOccurrence[] {
  if (equipment.archived) return list;
  const open = openOccurrences(list, equipment.id);
  if (open.length === 0) return [...list, newOccurrence(equipment, equipment.nextInspectionDate, now)];
  const first = open[0];
  if (first.dueDate === equipment.nextInspectionDate && first.site === equipment.site) return list;
  return list.map((o) => (o.id === first.id ? { ...o, dueDate: equipment.nextInspectionDate, site: equipment.site, updatedAt: now } : o));
}

/** Archivage : les échéances ouvertes sont annulées (elles ne comptent plus dans les taux). */
export function cancelOpen(list: InspectionOccurrence[], equipmentId: string, now: string): InspectionOccurrence[] {
  return list.map((o) => (o.equipmentId === equipmentId && o.status === "prevue" ? { ...o, status: "annulee" as const, updatedAt: now } : o));
}

/** Mise à niveau v1.3.0 : seule l'échéance courante de chaque matériel actif est enregistrée. */
export function migrationOccurrences(equipment: Equipment[], now: string): InspectionOccurrence[] {
  return equipment
    .filter((e) => !e.archived)
    .map((e) => newOccurrence(e, e.nextInspectionDate, now, "migration", `occ-mig-${e.id}-${e.nextInspectionDate}`));
}
