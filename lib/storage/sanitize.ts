/**
 * Validation défensive des données relues depuis LocalStorage (qui peuvent provenir
 * d'une version antérieure ou avoir été modifiées à la main). Les champs absents
 * reçoivent une valeur par défaut compatible ; les entrées inutilisables sont ignorées.
 */
import {
  CATEGORIES,
  DOMAINS,
  PRIORITIES,
  SITUATIONS,
  STATUSES,
} from "@/data/config";
import { DOCUMENT_STATES, DOCUMENT_TYPES, EQUIPMENT_KINDS, INSPECTION_RESULTS } from "@/data/equipment-config";
import { TRAINING_STATES } from "@/data/personnel-config";
import { isIsoDate } from "@/lib/dates";
import { normalizeSiteRef } from "@/lib/sites/site-ref";
import type {
  Equipment,
  EquipmentDocument,
  Inspection,
  InspectionResult,
} from "@/types/equipment";
import type { AnomalyObservation, Observation, ObservationSource } from "@/types/observation";
import type { Attachment, Person, PersonTraining } from "@/types/personnel";
import { MONTHLY_REPORT_FIELDS, type MonthlyReport } from "@/types/monthly-report";
import type { InspectionOccurrence } from "@/types/equipment";
import { SITE_ROLES, SITE_STATUSES, type ConstructionSite, type SiteMember, type SiteRecipient } from "@/types/site";

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const strOrNull = (v: unknown) => (typeof v === "string" && v ? v : null);
const dateOrNull = (v: unknown) => (isIsoDate(v) ? v : null);

export function includes<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (list as readonly string[]).includes(value);
}

function sanitizeSource(raw: unknown): ObservationSource | undefined {
  if (!isObj(raw) || raw.kind !== "inspection") return undefined;
  if (typeof raw.equipmentId !== "string" || typeof raw.inspectionId !== "string" || typeof raw.checkpointId !== "string") {
    return undefined;
  }
  return {
    kind: "inspection",
    equipmentId: raw.equipmentId,
    equipmentReference: str(raw.equipmentReference),
    equipmentName: str(raw.equipmentName),
    inspectionId: raw.inspectionId,
    checkpointId: raw.checkpointId,
  };
}

export function sanitizeObservation(raw: unknown): Observation | null {
  if (!isObj(raw)) return null;
  const o = raw;
  if (typeof o.id !== "string" || !o.id) return null;
  const site = normalizeSiteRef(o.site);
  if (!includes(DOMAINS, o.domain) || !site || !includes(CATEGORIES, o.category)) return null;
  if (!isIsoDate(o.date)) return null;
  const source = sanitizeSource(o.source);
  const base = {
    id: o.id,
    domain: o.domain,
    site,
    zone: str(o.zone),
    category: o.category,
    description: str(o.description),
    reporterName: str(o.reporterName),
    reporterCompany: str(o.reporterCompany),
    date: o.date,
    photoId: strOrNull(o.photoId),
    createdAt: str(o.createdAt),
    updatedAt: str(o.updatedAt),
    ...(source ? { source } : {}),
  };
  if (o.type === "bonne_pratique") return { ...base, type: "bonne_pratique" };
  if (o.type !== "anomalie") return null;
  const c = isObj(o.correction) ? o.correction : null;
  const anomaly: AnomalyObservation = {
    ...base,
    type: "anomalie",
    status: includes(STATUSES, o.status) ? o.status : "À traiter",
    situation: includes(SITUATIONS, o.situation) ? o.situation : "Situation dangereuse",
    concernedCompany: str(o.concernedCompany),
    priority: includes(PRIORITIES, o.priority) ? o.priority : "Modérée",
    responsible: str(o.responsible),
    ...(typeof o.responsibleId === "string" && o.responsibleId ? { responsibleId: o.responsibleId } : {}),
    dueDate: dateOrNull(o.dueDate),
    closedAt: dateOrNull(o.closedAt),
    correction:
      c && typeof c.description === "string"
        ? { description: c.description, photoId: strOrNull(c.photoId), recordedAt: isIsoDate(c.recordedAt) ? c.recordedAt : base.date }
        : null,
  };
  return anomaly;
}

export function sanitizeEquipment(raw: unknown): Equipment | null {
  if (!isObj(raw) || typeof raw.id !== "string" || !raw.id) return null;
  const site = normalizeSiteRef(raw.site);
  if (!site || !isIsoDate(raw.firstInspectionDate)) return null;
  const frequency = Number(raw.inspectionFrequency);
  return {
    id: raw.id,
    name: str(raw.name),
    kind: includes(EQUIPMENT_KINDS, raw.kind) ? raw.kind : "materiel",
    type: str(raw.type),
    reference: str(raw.reference),
    manufacturer: str(raw.manufacturer),
    chassisNumber: str(raw.chassisNumber),
    company: str(raw.company),
    site,
    inspectionFrequency: Number.isInteger(frequency) && frequency > 0 ? frequency : 30,
    firstInspectionDate: raw.firstInspectionDate,
    checklistTemplateId: str(raw.checklistTemplateId),
    lastInspectionDate: dateOrNull(raw.lastInspectionDate),
    nextInspectionDate: isIsoDate(raw.nextInspectionDate) ? raw.nextInspectionDate : raw.firstInspectionDate,
    archived: raw.archived === true,
    createdAt: str(raw.createdAt),
    updatedAt: str(raw.updatedAt),
  };
}

export function sanitizeDocument(raw: unknown): EquipmentDocument | null {
  if (!isObj(raw) || typeof raw.id !== "string" || typeof raw.equipmentId !== "string") return null;
  if (!includes(DOCUMENT_TYPES, raw.documentType)) return null;
  const state = includes(DOCUMENT_STATES, raw.state) ? raw.state : "a_renseigner";
  return {
    id: raw.id,
    equipmentId: raw.equipmentId,
    documentType: raw.documentType,
    state,
    reference: str(raw.reference),
    issueDate: dateOrNull(raw.issueDate),
    expirationDate: state === "avec_echeance" ? dateOrNull(raw.expirationDate) : null,
    attachmentId: strOrNull(raw.attachmentId),
    attachmentName: strOrNull(raw.attachmentName),
    attachmentType: strOrNull(raw.attachmentType),
    notes: str(raw.notes),
    updatedAt: str(raw.updatedAt),
  };
}

function sanitizeResult(raw: unknown): InspectionResult | null {
  if (!isObj(raw) || typeof raw.checkpointId !== "string" || !includes(INSPECTION_RESULTS, raw.result)) return null;
  return {
    id: str(raw.id) || raw.checkpointId,
    checkpointId: raw.checkpointId,
    checkpointNumber: Number(raw.checkpointNumber) || 0,
    checkpointLabel: str(raw.checkpointLabel),
    conditional: raw.conditional === true,
    result: raw.result,
    description: str(raw.description),
    domain: includes(DOMAINS, raw.domain) ? raw.domain : null,
    priority: includes(PRIORITIES, raw.priority) ? raw.priority : null,
    photoId: strOrNull(raw.photoId),
    observationId: strOrNull(raw.observationId),
  };
}

export function sanitizeInspection(raw: unknown): Inspection | null {
  if (!isObj(raw) || typeof raw.id !== "string" || typeof raw.equipmentId !== "string") return null;
  if (!isIsoDate(raw.inspectionDate) || !isObj(raw.equipment) || !Array.isArray(raw.results)) return null;
  const e = raw.equipment;
  const site = normalizeSiteRef(e.site);
  if (!site) return null;
  return {
    id: raw.id,
    submissionKey: str(raw.submissionKey) || raw.id,
    equipmentId: raw.equipmentId,
    equipment: {
      name: str(e.name),
      type: str(e.type),
      reference: str(e.reference),
      manufacturer: str(e.manufacturer),
      chassisNumber: str(e.chassisNumber),
      company: str(e.company),
      site,
    },
    inspectionDate: raw.inspectionDate,
    responsible: str(raw.responsible),
    ...(typeof raw.responsibleId === "string" && raw.responsibleId ? { responsibleId: raw.responsibleId } : {}),
    ...(typeof raw.scheduledOccurrenceId === "string" && raw.scheduledOccurrenceId
      ? { scheduledOccurrenceId: raw.scheduledOccurrenceId }
      : {}),
    correctionDeadline: dateOrNull(raw.correctionDeadline),
    checklistTemplateId: str(raw.checklistTemplateId),
    checklistTemplateName: str(raw.checklistTemplateName),
    results: raw.results.map(sanitizeResult).filter((r): r is InspectionResult => r !== null),
    createdAt: str(raw.createdAt),
  };
}

// ---------------------------------------------------------------- Personnel (v1.2.0)

export function sanitizePerson(raw: unknown): Person | null {
  if (!isObj(raw) || typeof raw.id !== "string" || !raw.id) return null;
  const siteId = normalizeSiteRef(raw.siteId);
  if (!siteId) return null;
  return {
    id: raw.id,
    firstName: str(raw.firstName),
    lastName: str(raw.lastName),
    cin: str(raw.cin),
    jobTitle: str(raw.jobTitle),
    company: str(raw.company),
    siteId,
    createdAt: str(raw.createdAt),
    updatedAt: str(raw.updatedAt),
    deletedAt: strOrNull(raw.deletedAt),
  };
}

export function sanitizeTraining(raw: unknown): PersonTraining | null {
  if (!isObj(raw) || typeof raw.personId !== "string" || typeof raw.categoryId !== "string") return null;
  const state = includes(TRAINING_STATES, raw.state) ? raw.state : "a_renseigner";
  return {
    id: str(raw.id) || `tr-${raw.personId}-${raw.categoryId}`,
    personId: raw.personId,
    categoryId: raw.categoryId,
    state,
    // Une échéance n'a de sens que pour « Formation avec échéance ».
    expirationDate: state === "avec_echeance" ? dateOrNull(raw.expirationDate) : null,
    attachmentIds: Array.isArray(raw.attachmentIds)
      ? [...new Set(raw.attachmentIds.filter((id): id is string => typeof id === "string" && id.length > 0))]
      : [],
    notes: str(raw.notes),
    updatedAt: str(raw.updatedAt),
  };
}

export function sanitizeAttachment(raw: unknown): Attachment | null {
  if (!isObj(raw) || typeof raw.id !== "string" || !raw.id) return null;
  const size = Number(raw.size);
  return {
    id: raw.id,
    fileName: str(raw.fileName) || "Justificatif",
    mimeType: str(raw.mimeType),
    size: Number.isFinite(size) && size >= 0 ? size : 0,
    createdAt: str(raw.createdAt),
  };
}

// ---------------------------------------------------------------- Indicateurs (v1.3.0)

/** Nombre positif ou nul, sinon `null` (valeur manquante — jamais convertie en zéro). */
function measure(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
}

export function sanitizeMonthlyReport(raw: unknown): MonthlyReport | null {
  if (!isObj(raw) || typeof raw.id !== "string" || !raw.id) return null;
  const siteId = normalizeSiteRef(raw.siteId);
  if (!siteId) return null;
  const year = Number(raw.year);
  const month = Number(raw.month);
  if (!Number.isInteger(year) || year < 2000 || year > 2100 || !Number.isInteger(month) || month < 1 || month > 12) return null;
  const values = Object.fromEntries(MONTHLY_REPORT_FIELDS.map((f) => [f, measure(raw[f])])) as Pick<MonthlyReport, (typeof MONTHLY_REPORT_FIELDS)[number]>;
  return { id: raw.id, siteId, year, month, ...values, createdAt: str(raw.createdAt), updatedAt: str(raw.updatedAt) };
}

export function sanitizeOccurrence(raw: unknown): InspectionOccurrence | null {
  if (!isObj(raw) || typeof raw.id !== "string" || typeof raw.equipmentId !== "string") return null;
  const site = normalizeSiteRef(raw.site);
  if (!site || !isIsoDate(raw.dueDate)) return null;
  const status = raw.status === "realisee" || raw.status === "annulee" ? raw.status : "prevue";
  return {
    id: raw.id,
    equipmentId: raw.equipmentId,
    site,
    dueDate: raw.dueDate,
    status,
    inspectionId: status === "realisee" ? strOrNull(raw.inspectionId) : null,
    origin: raw.origin === "migration" ? "migration" : "planning",
    createdAt: str(raw.createdAt),
    updatedAt: str(raw.updatedAt),
  };
}

// ---------------------------------------------------------------- Chantiers & équipes (v1.4.0)

export function sanitizeSite(raw: unknown): ConstructionSite | null {
  if (!isObj(raw) || typeof raw.id !== "string" || !raw.id.trim()) return null;
  const name = str(raw.name).trim();
  return {
    id: raw.id,
    name: name || raw.id,
    location: str(raw.location),
    description: str(raw.description),
    status: includes(SITE_STATUSES, raw.status) ? raw.status : "actif",
    createdAt: str(raw.createdAt),
    updatedAt: str(raw.updatedAt),
    archivedAt: strOrNull(raw.archivedAt),
  };
}

export function sanitizeSiteMember(raw: unknown): SiteMember | null {
  if (!isObj(raw) || typeof raw.id !== "string" || !raw.id || typeof raw.personId !== "string" || !raw.personId) return null;
  const siteId = normalizeSiteRef(raw.siteId);
  if (!siteId) return null;
  return {
    id: raw.id,
    siteId,
    personId: raw.personId,
    role: includes(SITE_ROLES, raw.role) ? raw.role : "Collaborateur",
    assignedAt: str(raw.assignedAt),
  };
}

export function sanitizeSiteRecipient(raw: unknown): SiteRecipient | null {
  if (!isObj(raw) || typeof raw.id !== "string" || !raw.id || typeof raw.email !== "string" || !raw.email.trim()) return null;
  const siteId = normalizeSiteRef(raw.siteId);
  if (!siteId) return null;
  return { id: raw.id, siteId, email: raw.email.trim(), createdAt: str(raw.createdAt), updatedAt: str(raw.updatedAt) };
}
