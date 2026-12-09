import type {
  CATEGORIES,
  DOMAINS,
  OBSERVATION_TYPES,
  PRIORITIES,
  SITUATIONS,
  STATUSES,
} from "@/data/config";
import type { SiteId } from "@/types/site";

export type Domain = (typeof DOMAINS)[number];
/** Référence de chantier : identifiant stable de l'annuaire des chantiers (v1.4.0). */
export type Site = SiteId;
export type Category = (typeof CATEGORIES)[number];
export type Situation = (typeof SITUATIONS)[number];
export type Priority = (typeof PRIORITIES)[number];
export type Status = (typeof STATUSES)[number];
export type ObservationType = (typeof OBSERVATION_TYPES)[number];

/** Date au format ISO court « AAAA-MM-JJ ». */
export type IsoDate = string;

/**
 * Référence vers une image :
 * - identifiant d'un blob stocké dans IndexedDB ;
 * - ou « demo:<nom> » pour une illustration statique servie depuis /public/demo.
 */
export type ImageRef = string;

export interface CorrectiveAction {
  description: string;
  photoId: ImageRef | null;
  /** Date à laquelle la correction a été enregistrée. */
  recordedAt: IsoDate;
}

/**
 * Origine d'une observation générée automatiquement (v1.1.0).
 * Champ facultatif : les observations créées en v1.0.0 n'en ont pas.
 */
export interface ObservationSource {
  kind: "inspection";
  equipmentId: string;
  /** Instantané de la référence et du nom du matériel au moment de l'inspection. */
  equipmentReference: string;
  equipmentName: string;
  inspectionId: string;
  checkpointId: string;
}

interface ObservationBase {
  /** Identifiant unique lisible, ex. « OBS-2026-0012 ». */
  id: string;
  domain: Domain;
  site: Site;
  zone: string;
  category: Category;
  description: string;
  reporterName: string;
  reporterCompany: string;
  /** Date du constat. */
  date: IsoDate;
  photoId: ImageRef | null;
  createdAt: string;
  updatedAt: string;
  /** Présent uniquement pour les observations issues d'une inspection. */
  source?: ObservationSource;
}

/** Observation négative nécessitant une action corrective. */
export interface AnomalyObservation extends ObservationBase {
  type: "anomalie";
  status: Status;
  situation: Situation;
  concernedCompany: string;
  priority: Priority;
  /** Nom du responsable, chaîne vide si non affecté. */
  responsible: string;
  /**
   * Identifiant de la personne du module Personnel, si le responsable y a été choisi (v1.2.0).
   * Le nom ci-dessus reste celui enregistré à la création : renommer ou supprimer la
   * personne ne modifie pas l'historique.
   */
  responsibleId?: string;
  /** Clôture prévue (échéance). */
  dueDate: IsoDate | null;
  /** Clôture effective. */
  closedAt: IsoDate | null;
  correction: CorrectiveAction | null;
}

/** Observation positive : aucune action corrective n'est requise. */
export interface GoodPracticeObservation extends ObservationBase {
  type: "bonne_pratique";
}

export type Observation = AnomalyObservation | GoodPracticeObservation;

export interface ObservationFilters {
  site: Site | "";
  from: IsoDate;
  to: IsoDate;
  search: string;
  status: Status | "";
  type: ObservationType | "";
}

export const EMPTY_FILTERS: ObservationFilters = {
  site: "",
  from: "",
  to: "",
  search: "",
  status: "",
  type: "",
};

/** Valeur d'un champ photo dans un formulaire. */
export type ImageValue =
  | { kind: "none" }
  | { kind: "existing"; ref: ImageRef }
  | { kind: "new"; file: File; previewUrl: string };
