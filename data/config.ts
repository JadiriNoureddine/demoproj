/**
 * Configuration de démonstration.
 * Toutes les listes de référence de l'application sont centralisées ici :
 * il suffit de modifier ces tableaux pour adapter la démo.
 */

export const DOMAINS = ["Sécurité (SOR)", "Santé", "Environnement"] as const;

// Les chantiers ne sont plus une liste figée : voir l'annuaire des chantiers (data/sites.ts,
// module « Chantiers & équipes », v1.4.0).

export const CATEGORIES = [
  "Nettoyage / stockage",
  "Véhicules / Équipement mobile",
  "Équipements de protection individuelle",
  "Travail en hauteur",
  "Méthode de travail — analyse des risques",
  "Installations électriques",
  "Environnement",
  "Autre",
] as const;

export const SITUATIONS = [
  "Situation dangereuse",
  "Comportement dangereux",
  "Non-conformité",
] as const;

export const PRIORITIES = ["Faible", "Modérée", "Élevée", "Critique"] as const;

export const STATUSES = ["À traiter", "En cours", "À valider", "Clôturée"] as const;

export const OBSERVATION_TYPES = ["anomalie", "bonne_pratique"] as const;

export const OBSERVATION_TYPE_LABELS = {
  anomalie: "Observation à corriger",
  bonne_pratique: "Bonne pratique",
} as const;

/** Valeur stockée lorsqu'aucun responsable n'est encore affecté. */
export const UNASSIGNED = "";
export const UNASSIGNED_LABEL = "À affecter par le staff";

/** Personnes fictives pouvant être désignées responsables. */
export const RESPONSIBLES = [
  "Karim Benali — Responsable HSE",
  "Salma Ouazzani — Responsable SST / E&S",
  "Hicham Tazi — Chef de chantier",
  "Nadia El Fassi — Conductrice de travaux",
  "Omar Chraibi — Chef d'équipe levage",
  "Leïla Bennani — Animatrice environnement",
] as const;

export const DEFAULT_REPORTER_COMPANY = "GMC";

export const IMAGE_ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const IMAGE_MAX_BYTES = 8 * 1024 * 1024;

/** Version affichée de l'application (doit correspondre à package.json). */
export const APP_VERSION = "1.4.0";
