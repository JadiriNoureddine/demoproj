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
