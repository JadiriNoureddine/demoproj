/** Listes de référence du module Personnel et formations. */
import type { StatusTone } from "@/lib/expiration";

/** États saisissables d'une rubrique de formation. */
export const TRAINING_STATES = ["a_renseigner", "non_concerne", "manquant", "ok_sans_echeance", "avec_echeance"] as const;

export const TRAINING_STATE_LABELS = {
  a_renseigner: "À renseigner",
  non_concerne: "Non concerné",
  manquant: "Manquant",
  ok_sans_echeance: "OK sans échéance",
  avec_echeance: "Formation avec échéance",
} as const;

/** Légende de la matrice. */
export const TRAINING_TONE_LABELS: Record<StatusTone, string> = {
  green: "Valide / OK sans échéance",
  orange: "Échéance dans 10 jours ou moins",
  red: "Expiré / manquant",
  grey: "Non concerné / à renseigner",
};

/** Fonctions proposées (saisie libre possible). */
export const JOB_TITLES = [
  "Ouvrier",
  "Technicien supérieur",
  "Conducteur d'engin",
  "Chef de chantier",
  "Responsable HSE",
  "Électricien",
  "Technicien laboratoire",
  "Grutier",
  "Topographe",
  "Chef d'équipe",
] as const;

export const DEFAULT_PERSON_COMPANY = "GMC";

/** Justificatifs : mêmes formats et taille maximale que les pièces jointes des matériels. */
export { ATTACHMENT_ACCEPTED_TYPES as JUSTIFICATIF_ACCEPTED_TYPES, ATTACHMENT_MAX_BYTES as JUSTIFICATIF_MAX_BYTES } from "@/data/equipment-config";

export const PERSONNEL_DISCLAIMER =
  "Suivi administratif de démonstration : ces statuts ne certifient ni l'aptitude médicale, ni la compétence, ni la conformité réglementaire.";
