import type { ExpiryStatus, StatusTone } from "@/lib/expiration";
import type {
  DOCUMENT_STATES,
  DOCUMENT_TYPES,
  EQUIPMENT_KINDS,
  INSPECTION_RESULTS,
} from "@/data/equipment-config";
import type { Category, Domain, ImageRef, IsoDate, Priority, Site } from "@/types/observation";

export type EquipmentKind = (typeof EQUIPMENT_KINDS)[number];
export type DocumentType = (typeof DOCUMENT_TYPES)[number];
export type DocumentState = (typeof DOCUMENT_STATES)[number];
export type InspectionResultValue = (typeof INSPECTION_RESULTS)[number];

/** Matériel ou zone faisant l'objet d'inspections planifiées. */
export interface Equipment {
  id: string;
  name: string;
  kind: EquipmentKind;
  type: string;
  /** Référence interne, ex. « PE520 ». */
  reference: string;
  manufacturer: string;
  chassisNumber: string;
  company: string;
  /** Chantier (les chantiers sont identifiés par leur nom, partagé avec les observations). */
  site: Site;
  /** Fréquence d'inspection en jours. */
  inspectionFrequency: number;
  firstInspectionDate: IsoDate;
  checklistTemplateId: string;
  lastInspectionDate: IsoDate | null;
  /** Dérivée : dernière inspection + fréquence, ou première inspection. */
  nextInspectionDate: IsoDate;
  /** Un matériel ayant un historique est archivé plutôt que supprimé. */
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EquipmentDocument {
  id: string;
  equipmentId: string;
  documentType: DocumentType;
  /** État saisi ; le statut affiché (couleur) est calculé à partir de l'état et de l'échéance. */
  state: DocumentState;
  reference: string;
  issueDate: IsoDate | null;
  /** Uniquement pour l'état « avec_echeance ». */
  expirationDate: IsoDate | null;
  attachmentId: string | null;
  attachmentName: string | null;
  attachmentType: string | null;
  notes: string;
  updatedAt: string;
}

/** Couleur et statut d'un document (calcul partagé : `lib/expiration.ts`). */
export type DocumentTone = StatusTone;
export type DocumentStatus = ExpiryStatus;

export interface ChecklistCheckpoint {
  /** Identifiant stable, ex. « PH-05 ». */
  id: string;
  label: string;
  /** Contrôle dépendant de l'équipement ou des exigences applicables. */
  conditional?: boolean;
  /** Catégorie d'observation si différente de celle du modèle. */
  category?: Category;
}

export interface ChecklistTemplate {
  id: string;
  name: string;
  description: string;
  /** Natures compatibles. */
  kinds: readonly EquipmentKind[];
  /** Types compatibles ; absent = tous les types de la nature. */
  compatibleTypes?: readonly string[];
  /** Catégorie des observations générées. */
  category: Category;
  checkpoints: readonly ChecklistCheckpoint[];
}

/** Résultat d'un point de contrôle, figé au moment de l'inspection. */
export interface InspectionResult {
  id: string;
  checkpointId: string;
  /** Numéro d'ordre (1, 2…) et libellé conservés pour l'historique. */
  checkpointNumber: number;
  checkpointLabel: string;
  conditional: boolean;
  result: InspectionResultValue;
  description: string;
  domain: Domain | null;
  priority: Priority | null;
  photoId: ImageRef | null;
  /** Observation créée pour une non-conformité. */
  observationId: string | null;
}

/** Instantané des informations du matériel au moment de l'inspection. */
export interface EquipmentSnapshot {
  name: string;
  type: string;
  reference: string;
  manufacturer: string;
  chassisNumber: string;
  company: string;
  site: Site;
}

/** Inspection enregistrée : historique non modifiable. */
export interface Inspection {
  /** Référence lisible, ex. « INS-2026-0001 ». */
  id: string;
  /** Clé d'idempotence générée à l'ouverture du formulaire. */
  submissionKey: string;
  equipmentId: string;
  equipment: EquipmentSnapshot;
  inspectionDate: IsoDate;
  responsible: string;
  /** Personne du module Personnel désignée responsable (facultatif, v1.2.0). */
  responsibleId?: string;
  /**
   * Échéance planifiée réalisée par cette inspection (v1.3.0). Absent pour une inspection
   * antérieure à v1.3.0 ou réalisée hors planning.
   */
  scheduledOccurrenceId?: string;
  correctionDeadline: IsoDate | null;
  checklistTemplateId: string;
  checklistTemplateName: string;
  results: InspectionResult[];
  createdAt: string;
}

/** État d'une échéance d'inspection planifiée. */
export type OccurrenceStatus = "prevue" | "realisee" | "annulee";

/**
 * Échéance d'inspection enregistrée (v1.3.0) : chaque date prévue est conservée, et reliée
 * explicitement à l'inspection qui la réalise. Aucune échéance historique n'est reconstituée.
 */
export interface InspectionOccurrence {
  id: string;
  equipmentId: string;
  site: Site;
  dueDate: IsoDate;
  status: OccurrenceStatus;
  /** Inspection ayant réalisé l'échéance (statut « realisee »). */
  inspectionId: string | null;
  /** Origine : planning normal, ou échéance courante enregistrée lors de la mise à niveau. */
  origin: "planning" | "migration";
  createdAt: string;
  updatedAt: string;
}
