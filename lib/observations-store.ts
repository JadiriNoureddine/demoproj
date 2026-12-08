/**
 * Opérations sur les observations, persistées dans LocalStorage
 * (clé « gmc-hse-demo:observations:v1 », inchangée depuis v1.0.0).
 */
import { resetBootstrap } from "@/lib/storage/bootstrap";
import { change, commit, invalidateAll } from "@/lib/storage/collection";
import { DEMO_RESET_KEYS } from "@/lib/storage/keys";
import { kvCommit, StorageWriteError } from "@/lib/storage/kv";
import { nextObservationIds } from "@/lib/equipment/inspection-logic";
import { documentsCollection, equipmentCollection, inspectionsCollection, observationsCollection } from "@/lib/stores";
import type { Observation } from "@/types/observation";

export { StorageWriteError as ObservationStorageError };

export const subscribe = observationsCollection.subscribe;
export const getSnapshot = observationsCollection.getSnapshot;
export const getServerSnapshot = observationsCollection.getServerSnapshot;

export function getObservations(): Observation[] {
  return observationsCollection.items();
}

/** Prochaine référence disponible pour l'année donnée, ex. « OBS-2026-0016 ». */
export function nextObservationId(year: number): string {
  return nextObservationIds(getObservations(), year, 1)[0];
}

function save(list: Observation[]) {
  commit([change(observationsCollection, list)]);
}

export function createObservation(observation: Observation) {
  save([observation, ...getObservations()]);
}

export function updateObservation(observation: Observation) {
  const list = getObservations();
  if (!list.some((o) => o.id === observation.id)) {
    throw new StorageWriteError("Observation introuvable : elle a peut-être été supprimée.");
  }
  save(list.map((o) => (o.id === observation.id ? observation : o)));
}

export function deleteObservation(id: string) {
  save(getObservations().filter((o) => o.id !== id));
}

/** Données actuelles de tous les modules (avant une restauration). */
export function snapshotAllData() {
  return {
    observations: observationsCollection.items(),
    equipment: equipmentCollection.items(),
    documents: documentsCollection.items(),
    inspections: inspectionsCollection.items(),
  };
}

/**
 * Restaure les données de démonstration des observations, matériels, documents et inspections
 * (liés entre eux). Le personnel et ses justificatifs ne sont pas modifiés.
 * Retourne les données remplacées.
 */
export function resetDemoData() {
  const previous = snapshotAllData();
  kvCommit(DEMO_RESET_KEYS.map((key) => [key, null]));
  resetBootstrap();
  invalidateAll();
  return previous;
}
