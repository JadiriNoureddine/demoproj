/** Clés LocalStorage de l'application (préfixe commun : `gmc-hse-demo:`). */
export const STORAGE_KEYS = {
  /** Observations (v1.0.0, clé inchangée pour la compatibilité). */
  observations: "gmc-hse-demo:observations:v1",
  equipment: "gmc-hse-demo:equipment:v1",
  equipmentDocuments: "gmc-hse-demo:equipment-documents:v1",
  inspections: "gmc-hse-demo:inspections:v1",
  /** Échéances d'inspection planifiées (v1.3.0). */
  inspectionSchedule: "gmc-hse-demo:inspection-schedule:v1",
  /** Personnel et formations (v1.2.0). */
  personnel: "gmc-hse-demo:personnel:v1",
  personnelTrainings: "gmc-hse-demo:personnel-trainings:v1",
  personnelAttachments: "gmc-hse-demo:personnel-attachments:v1",
  /** Bilans mensuels des chantiers (v1.3.0, modèle partagé avec le futur module Bilan mensuel). */
  monthlyReports: "gmc-hse-demo:monthly-reports:v1",
  /** Annuaire central des chantiers, collaborateurs affectés et destinataires (v1.4.0). */
  sites: "gmc-hse-demo:sites:v1",
  siteMembers: "gmc-hse-demo:site-members:v1",
  siteRecipients: "gmc-hse-demo:site-recipients:v1",
  /** Métadonnées : migrations et initialisations déjà effectuées. */
  meta: "gmc-hse-demo:meta",
} as const;

export const ALL_STORAGE_KEYS: readonly string[] = Object.values(STORAGE_KEYS);

/**
 * Clés remplacées par « Restaurer les données de démonstration » (page Observations) :
 * observations, matériels, documents, inspections et échéances, qui sont liés entre eux.
 * Le personnel, ses justificatifs, les bilans mensuels et l'annuaire des chantiers (avec
 * collaborateurs et destinataires) ne sont jamais effacés par cette action.
 */
export const DEMO_RESET_KEYS: readonly string[] = [
  STORAGE_KEYS.observations,
  STORAGE_KEYS.equipment,
  STORAGE_KEYS.equipmentDocuments,
  STORAGE_KEYS.inspections,
  STORAGE_KEYS.inspectionSchedule,
  STORAGE_KEYS.meta,
];
