/**
 * Collections persistées de l'application. Importer les données depuis ce module
 * garantit que l'initialisation (graines, migrations) a lieu avant toute lecture.
 */
import { runBootstrap } from "@/lib/storage/bootstrap";
import { createCollection, setBootstrap } from "@/lib/storage/collection";
import { STORAGE_KEYS } from "@/lib/storage/keys";
import {
  sanitizeAttachment,
  sanitizeDocument,
  sanitizeEquipment,
  sanitizeInspection,
  sanitizeMonthlyReport,
  sanitizeOccurrence,
  sanitizeObservation,
  sanitizePerson,
  sanitizeTraining,
} from "@/lib/storage/sanitize";

setBootstrap(() => runBootstrap());

export const observationsCollection = createCollection(STORAGE_KEYS.observations, sanitizeObservation);
export const equipmentCollection = createCollection(STORAGE_KEYS.equipment, sanitizeEquipment);
export const documentsCollection = createCollection(STORAGE_KEYS.equipmentDocuments, sanitizeDocument);
export const inspectionsCollection = createCollection(STORAGE_KEYS.inspections, sanitizeInspection);
export const personnelCollection = createCollection(STORAGE_KEYS.personnel, sanitizePerson);
export const trainingsCollection = createCollection(STORAGE_KEYS.personnelTrainings, sanitizeTraining);
export const personnelAttachmentsCollection = createCollection(STORAGE_KEYS.personnelAttachments, sanitizeAttachment);
export const occurrencesCollection = createCollection(STORAGE_KEYS.inspectionSchedule, sanitizeOccurrence);
export const monthlyReportsCollection = createCollection(STORAGE_KEYS.monthlyReports, sanitizeMonthlyReport);
