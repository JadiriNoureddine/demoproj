/**
 * Opérations sur les matériels, documents et inspections.
 * Les écritures multi-collections passent par `commit` (tout ou rien).
 */
import { assertSiteAssignable } from "@/lib/sites/site-store";
import { findChecklistTemplate } from "@/data/checklists";
import { deleteImage, saveFile } from "@/lib/image-db";
import { deleteFilesIfUnused } from "@/lib/image-refs";
import { persistImage } from "@/lib/observation-actions";
import { applyInspection, withSchedule } from "@/lib/equipment/schedule";
import { buildInspectionRecord, type InspectionInput } from "@/lib/equipment/inspection-logic";
import { cancelOpen, recordInspection, reschedule } from "@/lib/equipment/occurrences";
import { change, commit } from "@/lib/storage/collection";
import { StorageWriteError } from "@/lib/storage/kv";
import {
  documentsCollection,
  equipmentCollection,
  inspectionsCollection,
  observationsCollection,
  occurrencesCollection,
} from "@/lib/stores";
import { randomId } from "@/lib/utils";
import type { DocumentState, DocumentType, Equipment, EquipmentDocument, Inspection } from "@/types/equipment";
import type { Domain, ImageValue, Priority } from "@/types/observation";

// ---------------------------------------------------------------- Matériels

export type EquipmentInput = Pick<
  Equipment,
  | "name"
  | "kind"
  | "type"
  | "reference"
  | "manufacturer"
  | "chassisNumber"
  | "company"
  | "site"
  | "inspectionFrequency"
  | "firstInspectionDate"
  | "checklistTemplateId"
>;

export function isReferenceTaken(reference: string, exceptId?: string): boolean {
  const ref = reference.trim().toLowerCase();
  return equipmentCollection.items().some((e) => e.id !== exceptId && e.reference.trim().toLowerCase() === ref);
}

export function saveEquipment(input: EquipmentInput, previous?: Equipment): Equipment {
  const now = new Date().toISOString();
  const trimmed: EquipmentInput = {
    ...input,
    site: assertSiteAssignable(input.site, previous?.site),
    name: input.name.trim(),
    reference: input.reference.trim(),
    manufacturer: input.manufacturer.trim(),
    chassisNumber: input.chassisNumber.trim(),
    company: input.company.trim(),
  };
  const equipment = withSchedule(
    previous
      ? { ...previous, ...trimmed, updatedAt: now }
      : {
          ...trimmed,
          id: `eq-${randomId()}`,
          lastInspectionDate: null,
          nextInspectionDate: trimmed.firstInspectionDate,
          archived: false,
          createdAt: now,
          updatedAt: now,
        },
  );
  const list = equipmentCollection.items();
  commit([
    change(
      equipmentCollection,
      previous ? list.map((e) => (e.id === previous.id ? equipment : e)) : [...list, equipment],
    ),
    // L'échéance ouverte suit la date prévue (création : première inspection).
    change(occurrencesCollection, reschedule(occurrencesCollection.items(), equipment, now)),
  ]);
  return equipment;
}

/** Un matériel ayant des inspections ou des observations liées doit être archivé, pas supprimé. */
export function hasHistory(equipmentId: string): boolean {
  return (
    inspectionsCollection.items().some((i) => i.equipmentId === equipmentId) ||
    observationsCollection.items().some((o) => o.source?.equipmentId === equipmentId)
  );
}

export function setArchived(equipment: Equipment, archived: boolean) {
  const now = new Date().toISOString();
  const updated = { ...equipment, archived, updatedAt: now };
  const occurrences = occurrencesCollection.items();
  commit([
    change(equipmentCollection, equipmentCollection.items().map((e) => (e.id === equipment.id ? updated : e))),
    // Archivage : échéances ouvertes annulées ; restauration : nouvelle échéance à la date prévue.
    change(occurrencesCollection, archived ? cancelOpen(occurrences, equipment.id, now) : reschedule(occurrences, updated, now)),
  ]);
}

/** Supprime un matériel sans historique, ainsi que ses documents et pièces jointes. */
export async function deleteEquipment(equipment: Equipment): Promise<void> {
  if (hasHistory(equipment.id)) {
    throw new StorageWriteError("Ce matériel possède un historique : il doit être archivé.");
  }
  const docs = documentsCollection.items();
  const removed = docs.filter((d) => d.equipmentId === equipment.id);
  commit([
    change(equipmentCollection, equipmentCollection.items().filter((e) => e.id !== equipment.id)),
    change(documentsCollection, docs.filter((d) => d.equipmentId !== equipment.id)),
    change(occurrencesCollection, occurrencesCollection.items().filter((o) => o.equipmentId !== equipment.id)),
  ]);
  await deleteFilesIfUnused(removed.map((d) => d.attachmentId));
}

// ---------------------------------------------------------------- Documents

export type AttachmentValue =
  | { kind: "none" }
  | { kind: "existing"; id: string; name: string; type: string }
  | { kind: "new"; file: File };

export interface DocumentInput {
  state: DocumentState;
  reference: string;
  issueDate: string;
  expirationDate: string;
  notes: string;
  attachment: AttachmentValue;
}

export async function saveDocument(
  equipmentId: string,
  documentType: DocumentType,
  input: DocumentInput,
  previous?: EquipmentDocument,
): Promise<EquipmentDocument> {
  let created: string | null = null;
  let attachment: Pick<EquipmentDocument, "attachmentId" | "attachmentName" | "attachmentType"> = {
    attachmentId: null,
    attachmentName: null,
    attachmentType: null,
  };
  if (input.attachment.kind === "existing") {
    attachment = { attachmentId: input.attachment.id, attachmentName: input.attachment.name, attachmentType: input.attachment.type };
  } else if (input.attachment.kind === "new") {
    created = await saveFile(input.attachment.file, "doc");
    attachment = { attachmentId: created, attachmentName: input.attachment.file.name, attachmentType: input.attachment.file.type };
  }
  const withDates = input.state === "avec_echeance" || input.state === "sans_echeance";
  const document: EquipmentDocument = {
    id: previous?.id ?? `doc-${equipmentId}-${documentType}`,
    equipmentId,
    documentType,
    state: input.state,
    reference: withDates ? input.reference.trim() : "",
    issueDate: withDates && input.issueDate ? input.issueDate : null,
    expirationDate: input.state === "avec_echeance" ? input.expirationDate || null : null,
    ...attachment,
    notes: input.notes.trim(),
    updatedAt: new Date().toISOString(),
  };
  const others = documentsCollection
    .items()
    .filter((d) => !(d.equipmentId === equipmentId && d.documentType === documentType));
  try {
    commit([change(documentsCollection, [...others, document])]);
  } catch (error) {
    await deleteImage(created);
    throw error;
  }
  if (previous?.attachmentId && previous.attachmentId !== document.attachmentId) {
    await deleteFilesIfUnused([previous.attachmentId]);
  }
  return document;
}

// ---------------------------------------------------------------- Inspections

export interface CheckpointDraft {
  checkpointId: string;
  result: "" | "conforme" | "non_conforme" | "non_applicable";
  description: string;
  domain: Domain;
  priority: Priority;
  photo: ImageValue;
}

export interface InspectionDraft {
  submissionKey: string;
  inspectionDate: string;
  responsible: string;
  /** Personne du module Personnel désignée responsable (facultatif). */
  responsibleId?: string | null;
  correctionDeadline: string;
  checkpoints: CheckpointDraft[];
}

/**
 * Enregistre l'inspection, les observations liées et le planning du matériel en une seule
 * écriture atomique. Idempotent : une nouvelle tentative avec la même clé de soumission
 * renvoie l'inspection déjà enregistrée sans créer de doublon.
 */
export async function saveInspection(
  equipment: Equipment,
  draft: InspectionDraft,
): Promise<{ inspection: Inspection; created: boolean; observationIds: string[] }> {
  const existing = inspectionsCollection.items().find((i) => i.submissionKey === draft.submissionKey);
  if (existing) {
    return { inspection: existing, created: false, observationIds: existing.results.flatMap((r) => (r.observationId ? [r.observationId] : [])) };
  }
  const template = findChecklistTemplate(equipment.checklistTemplateId);
  if (!template) throw new StorageWriteError("Modèle de checklist introuvable pour ce matériel.");

  // 1. Photos dans IndexedDB (supprimées si l'écriture échoue).
  const createdFiles: string[] = [];
  const answers: InspectionInput["answers"] = [];
  try {
    for (const c of draft.checkpoints) {
      let photoId: string | null = null;
      if (c.result === "non_conforme") {
        const { ref, created } = await persistImage(c.photo);
        photoId = ref;
        if (created) createdFiles.push(created);
      }
      if (!c.result) throw new StorageWriteError("Tous les contrôles doivent être renseignés.");
      answers.push({ checkpointId: c.checkpointId, result: c.result, description: c.description, domain: c.domain, priority: c.priority, photoId });
    }

    // Revérification juste avant l'écriture (double clic, autre onglet).
    if (inspectionsCollection.items().some((i) => i.submissionKey === draft.submissionKey)) {
      throw new StorageWriteError("Cette inspection a déjà été enregistrée.");
    }

    // 2. Construction des enregistrements et écriture atomique.
    const now = new Date().toISOString();
    const observations = observationsCollection.items();
    const inspections = inspectionsCollection.items();
    const { inspection, observations: generated } = buildInspectionRecord({
      equipment,
      template,
      input: {
        submissionKey: draft.submissionKey,
        inspectionDate: draft.inspectionDate,
        responsible: draft.responsible,
        responsibleId: draft.responsibleId ?? null,
        correctionDeadline: draft.correctionDeadline || null,
        answers,
      },
      existingObservations: observations,
      existingInspections: inspections,
      now,
    });
    const current = equipmentCollection.items().find((e) => e.id === equipment.id) ?? equipment;
    const updated = applyInspection(current, draft.inspectionDate, now);
    // L'inspection réalise explicitement l'échéance ouverte la plus ancienne (si elle existe).
    const planned = recordInspection(occurrencesCollection.items(), updated, inspection.id, now);
    const linked = planned.occurrenceId ? { ...inspection, scheduledOccurrenceId: planned.occurrenceId } : inspection;
    commit([
      change(observationsCollection, [...generated, ...observations]),
      change(inspectionsCollection, [linked, ...inspections]),
      change(occurrencesCollection, planned.occurrences),
      change(equipmentCollection, equipmentCollection.items().map((e) => (e.id === equipment.id ? updated : e))),
    ]);
    return { inspection: linked, created: true, observationIds: generated.map((o) => o.id) };
  } catch (error) {
    for (const id of createdFiles) await deleteImage(id);
    throw error;
  }
}
