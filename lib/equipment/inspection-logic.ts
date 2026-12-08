/**
 * Logique pure de création d'une inspection et des observations liées.
 * Aucune dépendance au navigateur : testable et réutilisée par la graine de démonstration.
 */
import { DEFAULT_REPORTER_COMPANY } from "@/data/config";
import { INSPECTION_REPORTER } from "@/data/equipment-config";
import type {
  ChecklistTemplate,
  Equipment,
  Inspection,
  InspectionResult,
  InspectionResultValue,
} from "@/types/equipment";
import type { AnomalyObservation, Domain, ImageRef, Observation, Priority } from "@/types/observation";

/** Réponse saisie pour un point de contrôle (photo déjà enregistrée). */
export interface CheckpointAnswer {
  checkpointId: string;
  result: InspectionResultValue;
  description: string;
  domain: Domain;
  priority: Priority;
  photoId: ImageRef | null;
}

export interface InspectionInput {
  submissionKey: string;
  inspectionDate: string;
  responsible: string;
  /** Personne du module Personnel désignée responsable (facultatif). */
  responsibleId?: string | null;
  correctionDeadline: string | null;
  answers: CheckpointAnswer[];
}

function nextSequence(ids: string[], prefix: string): number {
  return ids.reduce((max, id) => {
    if (!id.startsWith(prefix)) return max;
    const n = Number.parseInt(id.slice(prefix.length), 10);
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);
}

/** Références « OBS-AAAA-NNNN » consécutives et libres. */
export function nextObservationIds(existing: Observation[], year: number, count: number): string[] {
  const prefix = `OBS-${year}-`;
  const start = nextSequence(existing.map((o) => o.id), prefix);
  return Array.from({ length: count }, (_, i) => `${prefix}${String(start + i + 1).padStart(4, "0")}`);
}

export function nextInspectionId(existing: Inspection[], year: number): string {
  const prefix = `INS-${year}-`;
  return `${prefix}${String(nextSequence(existing.map((i) => i.id), prefix) + 1).padStart(4, "0")}`;
}

export function snapshotEquipment(e: Equipment): Inspection["equipment"] {
  return {
    name: e.name,
    type: e.type,
    reference: e.reference,
    manufacturer: e.manufacturer,
    chassisNumber: e.chassisNumber,
    company: e.company,
    site: e.site,
  };
}

/**
 * Construit l'inspection (instantané historique) et une observation « à corriger »
 * par point non conforme, avec des identifiants stables et des liens réciproques.
 */
export function buildInspectionRecord(params: {
  equipment: Equipment;
  template: ChecklistTemplate;
  input: InspectionInput;
  existingObservations: Observation[];
  existingInspections: Inspection[];
  now: string;
}): { inspection: Inspection; observations: AnomalyObservation[] } {
  const { equipment, template, input, existingObservations, existingInspections, now } = params;
  const year = Number.parseInt(input.inspectionDate.slice(0, 4), 10);
  const inspectionId = nextInspectionId(existingInspections, year);
  const answers = new Map(input.answers.map((a) => [a.checkpointId, a]));
  const nonConforming = template.checkpoints.filter((c) => answers.get(c.id)?.result === "non_conforme");
  const observationIds = nextObservationIds(existingObservations, year, nonConforming.length);
  const observations: AnomalyObservation[] = [];

  const results: InspectionResult[] = template.checkpoints.map((checkpoint, index) => {
    const answer = answers.get(checkpoint.id);
    if (!answer) throw new Error(`Résultat manquant pour le contrôle ${checkpoint.id}.`);
    const nc = answer.result === "non_conforme";
    let observationId: string | null = null;
    if (nc) {
      observationId = observationIds[observations.length];
      observations.push({
        id: observationId,
        type: "anomalie",
        status: "À traiter",
        domain: answer.domain,
        category: checkpoint.category ?? template.category,
        situation: "Non-conformité",
        description: `${checkpoint.label} — ${answer.description.trim()}`,
        site: equipment.site,
        zone: `${equipment.reference} — ${equipment.name}`,
        concernedCompany: equipment.company,
        reporterName: INSPECTION_REPORTER,
        reporterCompany: DEFAULT_REPORTER_COMPANY,
        date: input.inspectionDate,
        priority: answer.priority,
        responsible: input.responsible,
        ...(input.responsible && input.responsibleId ? { responsibleId: input.responsibleId } : {}),
        dueDate: input.correctionDeadline,
        closedAt: null,
        correction: null,
        photoId: answer.photoId,
        createdAt: now,
        updatedAt: now,
        source: {
          kind: "inspection",
          equipmentId: equipment.id,
          equipmentReference: equipment.reference,
          equipmentName: equipment.name,
          inspectionId,
          checkpointId: checkpoint.id,
        },
      });
    }
    return {
      id: `${inspectionId}-${checkpoint.id}`,
      checkpointId: checkpoint.id,
      checkpointNumber: index + 1,
      checkpointLabel: checkpoint.label,
      conditional: !!checkpoint.conditional,
      result: answer.result,
      description: nc ? answer.description.trim() : "",
      domain: nc ? answer.domain : null,
      priority: nc ? answer.priority : null,
      photoId: nc ? answer.photoId : null,
      observationId,
    };
  });

  const inspection: Inspection = {
    id: inspectionId,
    submissionKey: input.submissionKey,
    equipmentId: equipment.id,
    equipment: snapshotEquipment(equipment),
    inspectionDate: input.inspectionDate,
    responsible: input.responsible,
    ...(input.responsible && input.responsibleId ? { responsibleId: input.responsibleId } : {}),
    correctionDeadline: input.correctionDeadline,
    checklistTemplateId: template.id,
    checklistTemplateName: template.name,
    results,
    createdAt: now,
  };
  return { inspection, observations };
}

/** Observations liées non clôturées d'un matériel (compteur calculé, jamais stocké). */
export function openLinkedObservations(observations: Observation[], equipmentId: string): AnomalyObservation[] {
  return observations.filter(
    (o): o is AnomalyObservation => o.type === "anomalie" && o.source?.equipmentId === equipmentId && o.status !== "Clôturée",
  );
}

export function linkedObservations(observations: Observation[], equipmentId: string): Observation[] {
  return observations.filter((o) => o.source?.equipmentId === equipmentId);
}

export function countResults(inspection: Inspection) {
  const count = (r: InspectionResultValue) => inspection.results.filter((x) => x.result === r).length;
  return { conforme: count("conforme"), nonConforme: count("non_conforme"), nonApplicable: count("non_applicable") };
}

/** Anomalies encore ouvertes parmi les observations générées par une inspection. */
export function openAnomaliesForInspection(inspection: Inspection, observations: Observation[]): number {
  const ids = new Set(inspection.results.map((r) => r.observationId).filter(Boolean));
  return observations.filter((o) => ids.has(o.id) && o.type === "anomalie" && o.status !== "Clôturée").length;
}
