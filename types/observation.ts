import type {
  CATEGORIES,
  DOMAINS,
  OBSERVATION_TYPES,
  PRIORITIES,
  SITES,
  SITUATIONS,
  STATUSES,
} from "@/data/config";

export type Domain = (typeof DOMAINS)[number];
export type Site = (typeof SITES)[number];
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
