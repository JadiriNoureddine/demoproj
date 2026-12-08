/**
 * Calcul partagé des statuts d'échéance (documents des matériels, formations du personnel).
 * Les comparaisons se font en jours calendaires (voir `diffCalendarDays`) : aucune dérive
 * liée aux fuseaux horaires ou aux changements d'heure.
 */
import { diffCalendarDays, formatDate } from "@/lib/dates";

/** Couleur d'un statut : vert, orange, rouge ou gris. */
export type StatusTone = "green" | "orange" | "red" | "grey";

export interface ExpiryStatus {
  tone: StatusTone;
  label: string;
  /** Jours calendaires restants (négatif si expiré), `null` sans date d'échéance. */
  daysRemaining: number | null;
}

/** Une échéance dans 0 à 10 jours (inclus) est signalée en orange. */
export const EXPIRY_WARNING_DAYS = 10;

/**
 * Statut d'une échéance :
 * - plus de 10 jours restants : « Valide » (vert) ;
 * - de 0 à 10 jours : « Échéance proche » (orange) ;
 * - date dépassée : « Expiré » (rouge) ;
 * - date absente : « À renseigner » (gris) — aucune date n'est inventée.
 */
export function expiryStatus(expirationDate: string | null | undefined, today: string): ExpiryStatus {
  if (!expirationDate || !today) return { tone: "grey", label: "À renseigner", daysRemaining: null };
  const days = diffCalendarDays(today, expirationDate);
  if (days < 0) return { tone: "red", label: "Expiré", daysRemaining: days };
  if (days <= EXPIRY_WARNING_DAYS) return { tone: "orange", label: "Échéance proche", daysRemaining: days };
  return { tone: "green", label: "Valide", daysRemaining: days };
}

/** Texte secondaire : « 12/10/2026 · dans 3 j », « … · depuis 5 j », « … · aujourd'hui ». */
export function expiryDetail(expirationDate: string | null | undefined, daysRemaining: number | null): string | null {
  if (!expirationDate) return null;
  const date = formatDate(expirationDate);
  if (daysRemaining === null) return date;
  if (daysRemaining < 0) return `${date} · depuis ${-daysRemaining} j`;
  if (daysRemaining === 0) return `${date} · aujourd'hui`;
  if (daysRemaining <= EXPIRY_WARNING_DAYS) return `${date} · dans ${daysRemaining} j`;
  return date;
}
