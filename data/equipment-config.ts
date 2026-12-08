/**
 * Configuration de démonstration du module « Équipements et inspections ».
 * Les chantiers, responsables, domaines et priorités sont partagés avec les observations
 * (voir data/config.ts).
 */

export const EQUIPMENT_KINDS = ["materiel", "zone"] as const;

export const EQUIPMENT_KIND_LABELS = {
  materiel: "Matériel",
  zone: "Zone",
} as const;

/** Types proposés dans le formulaire. `kind` détermine les champs obligatoires et les checklists compatibles. */
export const EQUIPMENT_TYPES = [
  { label: "Pelle hydraulique sur pneus", kind: "materiel" },
  { label: "Pelle hydraulique sur chenilles", kind: "materiel" },
  { label: "Chargeuse sur pneus", kind: "materiel" },
  { label: "Camion benne", kind: "materiel" },
  { label: "Nacelle élévatrice", kind: "materiel" },
  { label: "Grue mobile", kind: "materiel" },
  { label: "Groupe électrogène", kind: "materiel" },
  { label: "Autre matériel", kind: "materiel" },
  { label: "Zone de stockage", kind: "zone" },
  { label: "Zone de levage", kind: "zone" },
  { label: "Base vie", kind: "zone" },
  { label: "Atelier", kind: "zone" },
  { label: "Autre zone", kind: "zone" },
] as const;

/** Types de documents, dans l'ordre des colonnes du planning. */
export const DOCUMENT_TYPES = [
  "assurance",
  "carte_grise",
  "visite_technique",
  "controle_reglementaire",
  "vignette",
  "autorisation_circulation",
  "chronotachygraphe",
] as const;

export const DOCUMENT_TYPE_LABELS = {
  assurance: "Assurance",
  carte_grise: "Carte grise",
  visite_technique: "Visite technique",
  controle_reglementaire: "Contrôle réglementaire",
  vignette: "Vignette",
  autorisation_circulation: "Autorisation de circulation",
  chronotachygraphe: "Chronotachygraphe",
} as const;

/** États qu'un document peut prendre (saisis dans la fenêtre de gestion). */
export const DOCUMENT_STATES = [
  "a_renseigner",
  "non_applicable",
  "manquant",
  "sans_echeance",
  "avec_echeance",
] as const;

export const DOCUMENT_STATE_LABELS = {
  a_renseigner: "À renseigner",
  non_applicable: "Non applicable",
  manquant: "Manquant",
  sans_echeance: "Sans échéance",
  avec_echeance: "Document avec échéance",
} as const;

/** Seuil (en jours calendaires) en dessous duquel une échéance passe à l'orange. */
export { EXPIRY_WARNING_DAYS as DOCUMENT_WARNING_DAYS } from "@/lib/expiration";

export const ATTACHMENT_ACCEPTED_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
export const ATTACHMENT_MAX_BYTES = 8 * 1024 * 1024;

export const INSPECTION_RESULTS = ["conforme", "non_conforme", "non_applicable"] as const;

export const INSPECTION_RESULT_LABELS = {
  conforme: "Conforme",
  non_conforme: "Non conforme",
  non_applicable: "Non applicable",
} as const;

/** Libellés courts des domaines dans le formulaire d'inspection (valeurs partagées avec les observations). */
export const DOMAIN_SHORT_LABELS = {
  "Sécurité (SOR)": "Sécurité",
  Santé: "Santé",
  Environnement: "Environnement",
} as const;

/** Nom affiché comme « personne qui signale » sur les observations générées par une inspection. */
export const INSPECTION_REPORTER = "Administrateur HSE (inspection)";
