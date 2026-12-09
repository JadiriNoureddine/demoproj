import { DEFAULT_REPORTER_COMPANY, UNASSIGNED } from "@/data/config";
import type {
  Category,
  ImageValue,
  Domain,
  Observation,
  ObservationType,
  Priority,
  Site,
  Situation,
  Status,
} from "@/types/observation";

export interface ObservationFormValues {
  type: ObservationType;
  domain: Domain;
  site: Site;
  zone: string;
  category: Category | "";
  description: string;
  reporterName: string;
  reporterCompany: string;
  date: string;
  status: Status;
  situation: Situation | "";
  concernedCompany: string;
  priority: Priority;
  responsible: string;
  /** Identifiant de la personne du module Personnel ("" si aucun). */
  responsibleId: string;
  dueDate: string;
  closedAt: string;
}

export type FormErrors = Partial<Record<keyof ObservationFormValues | "photo", string>>;

export function emptyFormValues(today: string): ObservationFormValues {
  return {
    type: "anomalie",
    domain: "Sécurité (SOR)",
    site: "",
    zone: "",
    category: "",
    description: "",
    reporterName: "",
    reporterCompany: DEFAULT_REPORTER_COMPANY,
    date: today,
    status: "À traiter",
    situation: "",
    concernedCompany: "",
    priority: "Modérée",
    responsible: UNASSIGNED,
    responsibleId: "",
    dueDate: "",
    closedAt: "",
  };
}

export function valuesFromObservation(o: Observation, today: string): ObservationFormValues {
  const base = emptyFormValues(today);
  const common = {
    ...base,
    type: o.type,
    domain: o.domain,
    site: o.site,
    zone: o.zone,
    category: o.category,
    description: o.description,
    reporterName: o.reporterName,
    reporterCompany: o.reporterCompany,
    date: o.date,
  };
  if (o.type === "bonne_pratique") return common;
  return {
    ...common,
    status: o.status,
    situation: o.situation,
    concernedCompany: o.concernedCompany,
    priority: o.priority,
    responsible: o.responsible,
    responsibleId: o.responsibleId ?? "",
    dueDate: o.dueDate ?? "",
    closedAt: o.closedAt ?? "",
  };
}

/** Contrôle des champs obligatoires et de la cohérence des dates. */
export function validateObservationForm(v: ObservationFormValues, photo: ImageValue, today: string): FormErrors {
  const e: FormErrors = {};
  if (!v.site) e.site = "Sélectionnez un chantier actif.";
  if (!v.zone.trim()) e.zone = "Indiquez la zone ou l'emplacement du constat.";
  if (photo.kind === "none") e.photo = "Ajoutez une photo du constat.";
  if (!v.category) e.category = "Sélectionnez une catégorie.";
  if (!v.description.trim()) e.description = "Décrivez l'observation.";
  else if (v.description.trim().length < 10) e.description = "La description doit contenir au moins 10 caractères.";
  if (!v.reporterName.trim()) e.reporterName = "Indiquez le nom de la personne qui signale.";
  if (!v.reporterCompany.trim()) e.reporterCompany = "Indiquez la société de la personne qui signale.";
  if (!v.date) e.date = "Indiquez la date de l'observation.";
  else if (today && v.date > today) e.date = "La date de l'observation ne peut pas être dans le futur.";

  if (v.type === "anomalie") {
    if (!v.situation) e.situation = "Sélectionnez la situation.";
    if (!v.concernedCompany.trim()) e.concernedCompany = "Indiquez l'entreprise concernée par l'anomalie.";
    if (v.dueDate && v.date && v.dueDate < v.date) {
      e.dueDate = "La clôture prévue doit être postérieure à la date de l'observation.";
    }
    if (v.status === "Clôturée") {
      if (!v.closedAt) e.closedAt = "Indiquez la date de clôture effective.";
      else if (v.date && v.closedAt < v.date) e.closedAt = "La clôture ne peut pas précéder l'observation.";
      else if (today && v.closedAt > today) e.closedAt = "La date de clôture ne peut pas être dans le futur.";
    }
  }
  return e;
}
