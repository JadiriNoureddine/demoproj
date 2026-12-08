import { addDays, diffCalendarDays } from "@/lib/dates";
import type { Equipment } from "@/types/equipment";
import type { IsoDate } from "@/types/observation";

/** Prochaine inspection : dernière inspection + fréquence, sinon date de première inspection. */
export function computeNextInspection(
  lastInspectionDate: IsoDate | null,
  frequency: number,
  firstInspectionDate: IsoDate,
): IsoDate {
  return lastInspectionDate ? addDays(lastInspectionDate, frequency) : firstInspectionDate;
}

/** Recalcule la date de prochaine inspection (à appeler après toute modification du planning). */
export function withSchedule(e: Equipment): Equipment {
  return { ...e, nextInspectionDate: computeNextInspection(e.lastInspectionDate, e.inspectionFrequency, e.firstInspectionDate) };
}

/** Met à jour la dernière inspection (sans régression si une inspection plus ancienne est saisie). */
export function applyInspection(e: Equipment, inspectionDate: IsoDate, now: string): Equipment {
  const last = e.lastInspectionDate && e.lastInspectionDate > inspectionDate ? e.lastInspectionDate : inspectionDate;
  return withSchedule({ ...e, lastInspectionDate: last, updatedAt: now });
}

/** Nombre de jours de retard (> 0) ou jours restants (≤ 0 → négatif) par rapport à aujourd'hui. */
export function inspectionDelay(e: Equipment, today: string): number {
  return today ? diffCalendarDays(e.nextInspectionDate, today) : 0;
}

export function isInspectionOverdue(e: Equipment, today: string): boolean {
  return !e.archived && !!today && e.nextInspectionDate < today;
}

export function frequencyLabel(days: number): string {
  return days === 1 ? "Tous les jours" : `Tous les ${days} jours`;
}
