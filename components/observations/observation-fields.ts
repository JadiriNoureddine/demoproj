import { OBSERVATION_TYPE_LABELS } from "@/data/config";
import { siteNameOf } from "@/lib/sites/site-store";
import { formatDate } from "@/lib/dates";
import { responsibleLabel } from "@/lib/observation-utils";
import type { Observation } from "@/types/observation";

export interface DetailField {
  label: string;
  value: string;
  wide?: boolean;
}

/** Champs de la fiche, partagés entre la fenêtre de détail et le rapport imprimable. */
export function detailFields(o: Observation): DetailField[] {
  const a = o.type === "anomalie" ? o : null;
  const na = "Sans objet";
  return [
    { label: "Référence", value: o.id },
    { label: "Type", value: OBSERVATION_TYPE_LABELS[o.type] },
    { label: "Statut", value: a ? a.status : "Bonne pratique" },
    { label: "Domaine", value: o.domain },
    { label: "Situation", value: a ? a.situation : na },
    { label: "Priorité", value: a ? a.priority : na },
    { label: "Catégorie", value: o.category },
    { label: "Chantier", value: siteNameOf(o.site) },
    { label: "Zone / emplacement", value: o.zone },
    { label: "Personne qui signale", value: o.reporterName || "—" },
    { label: "Société de la personne qui signale", value: o.reporterCompany || "—" },
    { label: "Entreprise concernée", value: a ? a.concernedCompany || "—" : na },
    { label: "Responsable", value: a ? responsibleLabel(o) : na },
    { label: "Date de l'observation", value: formatDate(o.date) },
    { label: "Clôture prévue", value: a ? formatDate(a.dueDate, "Non définie") : na },
    { label: "Clôture effective", value: a ? formatDate(a.closedAt, "Non clôturée") : na },
    ...(o.source
      ? [
          { label: "Source", value: `Inspection ${o.source.inspectionId}` },
          { label: "Équipement", value: `${o.source.equipmentReference} — ${o.source.equipmentName}` },
        ]
      : []),
  ];
}
