/**
 * Une même photo peut être référencée par une inspection (historique) et par l'observation
 * générée. Elle n'est supprimée d'IndexedDB que lorsque plus aucun enregistrement ne l'utilise.
 */
import { deleteImage } from "@/lib/image-db";
import { documentsCollection, inspectionsCollection, observationsCollection, trainingsCollection } from "@/lib/stores";

export function referencedFileIds(): Set<string> {
  const refs = new Set<string>();
  for (const o of observationsCollection.items()) {
    if (o.photoId) refs.add(o.photoId);
    if (o.type === "anomalie" && o.correction?.photoId) refs.add(o.correction.photoId);
  }
  for (const i of inspectionsCollection.items()) for (const r of i.results) if (r.photoId) refs.add(r.photoId);
  for (const d of documentsCollection.items()) if (d.attachmentId) refs.add(d.attachmentId);
  // Justificatifs du personnel, y compris ceux des fiches dans la corbeille (restaurables).
  for (const t of trainingsCollection.items()) for (const id of t.attachmentIds) refs.add(id);
  return refs;
}

/** Supprime les fichiers qui ne sont plus référencés (à appeler après l'enregistrement). */
export async function deleteFilesIfUnused(ids: Array<string | null | undefined>): Promise<void> {
  const used = referencedFileIds();
  for (const id of new Set(ids)) if (id && !used.has(id)) await deleteImage(id);
}
