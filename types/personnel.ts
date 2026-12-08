import type { TRAINING_STATES } from "@/data/personnel-config";
import type { IsoDate, Site } from "@/types/observation";

/** Fiche d'une personne. L'identifiant interne est indépendant de la CIN. */
export interface Person {
  id: string;
  firstName: string;
  lastName: string;
  /** Numéro de CIN (fictif dans la démonstration). Unique parmi les fiches actives. */
  cin: string;
  jobTitle: string;
  company: string;
  /** Chantier d'affectation (valeur de la liste des chantiers). */
  siteId: Site;
  createdAt: string;
  updatedAt: string;
  /** Date de mise à la corbeille (ISO), `null` pour une fiche active. */
  deletedAt: string | null;
}

export interface TrainingCategory {
  /** Identifiant stable, enregistré dans les données. */
  id: string;
  label: string;
  displayOrder: number;
}

export type TrainingState = (typeof TRAINING_STATES)[number];

/** Suivi d'une rubrique pour une personne (une seule par couple personne / rubrique). */
export interface PersonTraining {
  id: string;
  personId: string;
  categoryId: string;
  state: TrainingState;
  /** Seule date saisie : l'échéance. Renseignée uniquement pour « Formation avec échéance ». */
  expirationDate: IsoDate | null;
  /** Identifiants des justificatifs (métadonnées dans LocalStorage, fichiers dans IndexedDB). */
  attachmentIds: string[];
  notes: string;
  updatedAt: string;
}

/** Métadonnées d'un justificatif. Le fichier lui-même est un blob dans IndexedDB. */
export interface Attachment {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  createdAt: string;
}
