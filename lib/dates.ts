import type { IsoDate } from "@/types/observation";

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isIsoDate(value: unknown): value is IsoDate {
  return typeof value === "string" && ISO_RE.test(value);
}

/** Date du jour (fuseau local) au format AAAA-MM-JJ. À n'appeler que côté client. */
export function todayIso(): IsoDate {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** « 2026-10-02 » → « 02/10/2026 ». Sans objet Date : aucun décalage de fuseau. */
export function formatDate(value: IsoDate | null | undefined, fallback = "—"): string {
  if (!value) return fallback;
  const m = ISO_RE.exec(value);
  if (!m) return fallback;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

/** Date longue en français, ex. « 2 octobre 2026 ». */
export function formatLongDate(value: IsoDate | null | undefined, fallback = "—"): string {
  if (!value || !ISO_RE.test(value)) return fallback;
  const [y, m, d] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function toUtcDay(value: IsoDate): number {
  const [y, m, d] = value.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Différence en jours calendaires (b − a), indépendante du fuseau horaire et
 * des changements d'heure : les dates sont comparées à minuit UTC.
 */
export function diffCalendarDays(a: IsoDate, b: IsoDate): number {
  return Math.round((toUtcDay(b) - toUtcDay(a)) / 86_400_000);
}

/** Ajoute un nombre de jours calendaires, ex. addDays("2026-10-02", 10) → "2026-10-12". */
export function addDays(value: IsoDate, days: number): IsoDate {
  const date = new Date(toUtcDay(value) + days * 86_400_000);
  return date.toISOString().slice(0, 10);
}

/** Jour local (AAAA-MM-JJ) d'un horodatage ISO, ex. date de mise à la corbeille. */
export function localDateOf(timestamp: string | null | undefined): IsoDate | null {
  if (!timestamp) return null;
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
