import { OBSERVATION_TYPE_LABELS, UNASSIGNED_LABEL } from "@/data/config";
import { formatDate } from "@/lib/dates";
import type { Observation, ObservationFilters } from "@/types/observation";

export function isAnomaly(o: Observation): o is Extract<Observation, { type: "anomalie" }> {
  return o.type === "anomalie";
}

export function responsibleLabel(o: Observation): string {
  if (!isAnomaly(o)) return "—";
  return o.responsible || UNASSIGNED_LABEL;
}

/** Une anomalie non clôturée dont l'échéance est dépassée. */
export function isOverdue(o: Observation, today: string): boolean {
  return isAnomaly(o) && o.status !== "Clôturée" && !!o.dueDate && o.dueDate < today;
}

/** Normalise pour une recherche insensible à la casse et aux accents. */
export function normalizeText(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** `siteName` : nom actuel d'un chantier, pour la recherche textuelle (identifiant par défaut). */
export function filterObservations(list: Observation[], filters: ObservationFilters, siteName: (id: string) => string = (id) => id): Observation[] {
  const query = normalizeText(filters.search);
  return list
    .filter((o) => {
      if (filters.site && o.site !== filters.site) return false;
      if (filters.from && o.date < filters.from) return false;
      if (filters.to && o.date > filters.to) return false;
      if (filters.type && o.type !== filters.type) return false;
      if (filters.status && (!isAnomaly(o) || o.status !== filters.status)) return false;
      if (query) {
        const haystack = normalizeText(`${o.description} ${o.id} ${siteName(o.site)} ${o.zone}`);
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => (a.date === b.date ? b.id.localeCompare(a.id) : b.date.localeCompare(a.date)));
}

export function hasActiveFilters(filters: ObservationFilters): boolean {
  return Object.values(filters).some((v) => v !== "");
}

const CSV_HEADERS = [
  "Référence",
  "Type",
  "Domaine",
  "Date",
  "Chantier",
  "Zone / emplacement",
  "Catégorie",
  "Description",
  "Personne qui signale",
  "Société",
  "Situation",
  "Entreprise concernée",
  "Priorité",
  "Statut",
  "Responsable",
  "Clôture prévue",
  "Clôture effective",
  "Action corrective",
  "Source",
];

export function csvCell(value: string): string {
  // Neutralise l'injection de formules dans les tableurs.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** CSV séparé par des points-virgules (format attendu par Excel en français). */
export function observationsToCsv(list: Observation[], siteName: (id: string) => string = (id) => id): string {
  const rows = list.map((o) => {
    const a = isAnomaly(o) ? o : null;
    return [
      o.id,
      OBSERVATION_TYPE_LABELS[o.type],
      o.domain,
      formatDate(o.date, ""),
      siteName(o.site),
      o.zone,
      o.category,
      o.description,
      o.reporterName,
      o.reporterCompany,
      a?.situation ?? "",
      a?.concernedCompany ?? "",
      a?.priority ?? "",
      a?.status ?? "Bonne pratique",
      a ? responsibleLabel(o) : "",
      formatDate(a?.dueDate, ""),
      formatDate(a?.closedAt, ""),
      a?.correction?.description ?? "",
      o.source ? `Inspection ${o.source.inspectionId} · ${o.source.equipmentReference}` : "",
    ]
      .map(csvCell)
      .join(";");
  });
  return [CSV_HEADERS.map(csvCell).join(";"), ...rows].join("\r\n");
}

export function downloadCsv(content: string, filename: string) {
  const blob = new Blob(["﻿", content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
