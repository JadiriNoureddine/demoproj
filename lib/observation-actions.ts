/**
 * Opérations métier : elles coordonnent IndexedDB (photos) et LocalStorage (observations)
 * en nettoyant les images si l'enregistrement échoue.
 */
import { deleteImage, saveImage } from "@/lib/image-db";
import {
  createObservation,
  deleteObservation,
  getSnapshot,
  nextObservationId,
  updateObservation,
} from "@/lib/observations-store";
import type { ObservationFormValues } from "@/lib/observation-form";
import type { AnomalyObservation, ImageRef, ImageValue, Observation } from "@/types/observation";

async function persistImage(value: ImageValue): Promise<{ ref: ImageRef | null; created: ImageRef | null }> {
  if (value.kind === "none") return { ref: null, created: null };
  if (value.kind === "existing") return { ref: value.ref, created: null };
  const ref = await saveImage(value.file);
  return { ref, created: ref };
}

function buildObservation(
  v: ObservationFormValues,
  meta: { id: string; createdAt: string; photoId: ImageRef | null; previous?: Observation },
): Observation {
  const now = new Date().toISOString();
  const base = {
    id: meta.id,
    domain: v.domain,
    site: v.site,
    zone: v.zone.trim(),
    category: v.category as Observation["category"],
    description: v.description.trim(),
    reporterName: v.reporterName.trim(),
    reporterCompany: v.reporterCompany.trim(),
    date: v.date,
    photoId: meta.photoId,
    createdAt: meta.createdAt,
    updatedAt: now,
  };
  if (v.type === "bonne_pratique") return { ...base, type: "bonne_pratique" };
  const previous = meta.previous?.type === "anomalie" ? meta.previous : null;
  const closed = v.status === "Clôturée";
  return {
    ...base,
    type: "anomalie",
    status: v.status,
    situation: v.situation as AnomalyObservation["situation"],
    concernedCompany: v.concernedCompany.trim(),
    priority: v.priority,
    responsible: v.responsible,
    dueDate: v.dueDate || null,
    closedAt: closed ? v.closedAt || null : null,
    correction: previous?.correction ?? null,
  };
}

export async function createFromForm(v: ObservationFormValues, photo: ImageValue): Promise<Observation> {
  const { ref, created } = await persistImage(photo);
  const year = Number.parseInt(v.date.slice(0, 4), 10) || new Date().getFullYear();
  const observation = buildObservation(v, {
    id: nextObservationId(year),
    createdAt: new Date().toISOString(),
    photoId: ref,
  });
  try {
    createObservation(observation);
  } catch (error) {
    await deleteImage(created);
    throw error;
  }
  return observation;
}

export async function updateFromForm(previous: Observation, v: ObservationFormValues, photo: ImageValue): Promise<Observation> {
  const { ref, created } = await persistImage(photo);
  const observation = buildObservation(v, { id: previous.id, createdAt: previous.createdAt, photoId: ref, previous });
  try {
    updateObservation(observation);
  } catch (error) {
    await deleteImage(created);
    throw error;
  }
  // Nettoyage des images qui ne sont plus référencées.
  if (previous.photoId && previous.photoId !== ref) await deleteImage(previous.photoId);
  if (previous.type === "anomalie" && observation.type === "bonne_pratique") {
    await deleteImage(previous.correction?.photoId);
  }
  return observation;
}

export interface CorrectionInput {
  responsible: string;
  priority: AnomalyObservation["priority"];
  status: AnomalyObservation["status"];
  description: string;
  photo: ImageValue;
  closedAt: string;
  recordedAt: string;
}

export async function saveCorrection(previous: AnomalyObservation, input: CorrectionInput): Promise<AnomalyObservation> {
  const { ref, created } = await persistImage(input.photo);
  const closed = input.status === "Clôturée";
  const observation: AnomalyObservation = {
    ...previous,
    responsible: input.responsible,
    priority: input.priority,
    status: input.status,
    closedAt: closed ? input.closedAt || null : null,
    correction: {
      description: input.description.trim(),
      photoId: ref,
      recordedAt: previous.correction?.recordedAt ?? input.recordedAt,
    },
    updatedAt: new Date().toISOString(),
  };
  try {
    updateObservation(observation);
  } catch (error) {
    await deleteImage(created);
    throw error;
  }
  const oldPhoto = previous.correction?.photoId;
  if (oldPhoto && oldPhoto !== ref) await deleteImage(oldPhoto);
  return observation;
}

export function closeObservation(previous: AnomalyObservation, closedAt: string): AnomalyObservation {
  const observation: AnomalyObservation = {
    ...previous,
    status: "Clôturée",
    closedAt,
    updatedAt: new Date().toISOString(),
  };
  updateObservation(observation);
  return observation;
}

export async function removeObservation(o: Observation): Promise<void> {
  deleteObservation(o.id);
  await deleteImage(o.photoId);
  if (o.type === "anomalie") await deleteImage(o.correction?.photoId);
}

/** Supprime toutes les photos importées par l'utilisateur pour une liste d'observations. */
export async function purgeImages(list: Observation[]): Promise<void> {
  const current = new Set(
    getSnapshot().observations.flatMap((o) => [o.photoId, o.type === "anomalie" ? o.correction?.photoId : null]),
  );
  for (const o of list) {
    const refs = [o.photoId, o.type === "anomalie" ? o.correction?.photoId : null];
    for (const ref of refs) if (ref && !current.has(ref)) await deleteImage(ref);
  }
}
