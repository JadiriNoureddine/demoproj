/** Clés LocalStorage de l'application (préfixe commun : `gmc-hse-demo:`). */
export const STORAGE_KEYS = {
  /** Observations (v1.0.0, clé inchangée pour la compatibilité). */
  observations: "gmc-hse-demo:observations:v1",
  equipment: "gmc-hse-demo:equipment:v1",
  equipmentDocuments: "gmc-hse-demo:equipment-documents:v1",
  inspections: "gmc-hse-demo:inspections:v1",
  /** Métadonnées : migrations et initialisations déjà effectuées. */
  meta: "gmc-hse-demo:meta",
} as const;

export const ALL_STORAGE_KEYS: readonly string[] = Object.values(STORAGE_KEYS);
