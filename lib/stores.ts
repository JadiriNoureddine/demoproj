/**
 * Collections persistées de l'application. Importer les données depuis ce module
 * garantit que l'initialisation (graines, migrations) a lieu avant toute lecture.
 */
import { runBootstrap } from "@/lib/storage/bootstrap";
import { createCollection, setBootstrap } from "@/lib/storage/collection";
import { STORAGE_KEYS } from "@/lib/storage/keys";
import { sanitizeDocument, sanitizeEquipment, sanitizeInspection, sanitizeObservation } from "@/lib/storage/sanitize";

setBootstrap(() => runBootstrap());

export const observationsCollection = createCollection(STORAGE_KEYS.observations, sanitizeObservation);
export const equipmentCollection = createCollection(STORAGE_KEYS.equipment, sanitizeEquipment);
export const documentsCollection = createCollection(STORAGE_KEYS.equipmentDocuments, sanitizeDocument);
export const inspectionsCollection = createCollection(STORAGE_KEYS.inspections, sanitizeInspection);
