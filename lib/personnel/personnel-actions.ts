/**
 * Opérations du module Personnel. Les écritures passent par `commit` (tout ou rien) ;
 * les justificatifs sont d'abord copiés dans IndexedDB, puis référencés, et supprimés
 * si l'enregistrement échoue : aucune donnée incohérente n'est laissée.
 */
import { assertSiteAssignable } from "@/lib/sites/site-store";
import { TRAINING_CATEGORIES, findTrainingCategory } from "@/data/training-categories";
import { deleteImage, saveFile, validateAttachmentFile } from "@/lib/image-db";
import { deleteFilesIfUnused } from "@/lib/image-refs";
import {
  findActiveCinOwner,
  fullName,
  indexTrainings,
  initialTrainings,
  normalizeCin,
  trainingId,
  trainingKey,
} from "@/lib/personnel/personnel-logic";
import { change, commit } from "@/lib/storage/collection";
import { StorageWriteError } from "@/lib/storage/kv";
import { personnelAttachmentsCollection, personnelCollection, trainingsCollection } from "@/lib/stores";
import { randomId } from "@/lib/utils";
import type { Site } from "@/types/observation";
import type { Attachment, Person, PersonTraining, TrainingState } from "@/types/personnel";

/** Erreur métier affichée telle quelle à l'utilisateur. */
export class PersonnelError extends StorageWriteError {}

/** Restauration impossible : la CIN est déjà utilisée par une fiche active. */
export class CinConflictError extends PersonnelError {
  constructor(public readonly owner: Person) {
    super(`La CIN est déjà attribuée à ${fullName(owner)} (fiche active). Modifiez la CIN pour restaurer cette fiche.`);
  }
}

// ---------------------------------------------------------------- Personnes

export interface PersonInput {
  firstName: string;
  lastName: string;
  cin: string;
  jobTitle: string;
  company: string;
  siteId: Site;
}

export type PersonErrors = Partial<Record<keyof PersonInput, string>>;

export function validatePersonInput(input: PersonInput, people: Person[], exceptId?: string): PersonErrors {
  const e: PersonErrors = {};
  if (!input.lastName.trim()) e.lastName = "Indiquez le nom.";
  if (!input.firstName.trim()) e.firstName = "Indiquez le prénom.";
  if (!input.cin.trim()) e.cin = "Indiquez la CIN.";
  else if (normalizeCin(input.cin).length < 3) e.cin = "La CIN doit contenir au moins 3 lettres ou chiffres.";
  else {
    const owner = findActiveCinOwner(people, input.cin, exceptId);
    if (owner) e.cin = `Cette CIN est déjà attribuée à ${fullName(owner)}.`;
  }
  if (!input.jobTitle.trim()) e.jobTitle = "Indiquez la fonction.";
  if (!input.company.trim()) e.company = "Indiquez l'entreprise.";
  return e;
}

function clean(input: PersonInput): PersonInput {
  return {
    firstName: input.firstName.trim().replace(/\s+/g, " "),
    lastName: input.lastName.trim().replace(/\s+/g, " "),
    cin: input.cin.trim().toUpperCase(),
    jobTitle: input.jobTitle.trim(),
    company: input.company.trim(),
    siteId: input.siteId,
  };
}

/** Complète les rubriques manquantes d'une personne (« À renseigner »), sans toucher aux autres. */
function withAllCategories(personId: string, trainings: PersonTraining[], now: string): PersonTraining[] {
  const index = indexTrainings(trainings);
  const missing = initialTrainings(personId, now).filter((t) => !index.has(trainingKey(personId, t.categoryId)));
  return missing.length ? [...trainings, ...missing] : trainings;
}

/**
 * Crée ou modifie une fiche. Une création initialise les 24 rubriques « À renseigner ».
 * Une modification ne touche pas aux rubriques ni aux justificatifs.
 * `restore: true` remet en même temps une fiche de la corbeille parmi les actives.
 */
export function savePerson(input: PersonInput, previous?: Person, options: { restore?: boolean } = {}): Person {
  const people = personnelCollection.items();
  input = { ...input, siteId: assertSiteAssignable(input.siteId, previous?.siteId) };
  const errors = validatePersonInput(input, people, previous?.id);
  const first = Object.values(errors)[0];
  if (first) throw new PersonnelError(first);
  if (previous && !people.some((p) => p.id === previous.id)) {
    throw new PersonnelError("Fiche introuvable : elle a peut-être été modifiée dans un autre onglet.");
  }
  const now = new Date().toISOString();
  const values = clean(input);
  const current = previous ? people.find((p) => p.id === previous.id)! : null;
  const person: Person = current
    ? { ...current, ...values, updatedAt: now, deletedAt: options.restore ? null : current.deletedAt }
    : { ...values, id: `per-${randomId()}`, createdAt: now, updatedAt: now, deletedAt: null };
  const trainings = withAllCategories(person.id, trainingsCollection.items(), now);
  commit([
    change(personnelCollection, current ? people.map((p) => (p.id === person.id ? person : p)) : [...people, person]),
    change(trainingsCollection, trainings),
  ]);
  return person;
}

/** Suppression réversible : la fiche, ses 24 rubriques et ses justificatifs sont conservés. */
export function moveToTrash(person: Person): Person {
  const people = personnelCollection.items();
  const current = people.find((p) => p.id === person.id);
  if (!current) throw new PersonnelError("Fiche introuvable.");
  if (current.deletedAt) return current;
  const updated: Person = { ...current, deletedAt: new Date().toISOString() };
  commit([change(personnelCollection, people.map((p) => (p.id === person.id ? updated : p)))]);
  return updated;
}

/**
 * Restaure une fiche avec son identifiant d'origine. Si sa CIN est désormais utilisée par une
 * fiche active, rien n'est modifié et une `CinConflictError` est levée (aucun écrasement).
 */
export function restorePerson(person: Person): Person {
  const people = personnelCollection.items();
  const current = people.find((p) => p.id === person.id);
  if (!current) throw new PersonnelError("Fiche introuvable.");
  if (!current.deletedAt) return current;
  const owner = findActiveCinOwner(people, current.cin, current.id);
  if (owner) throw new CinConflictError(owner);
  const now = new Date().toISOString();
  const restored: Person = { ...current, deletedAt: null, updatedAt: now };
  commit([
    change(personnelCollection, people.map((p) => (p.id === person.id ? restored : p))),
    change(trainingsCollection, withAllCategories(person.id, trainingsCollection.items(), now)),
  ]);
  return restored;
}

// ---------------------------------------------------------------- Rubriques et justificatifs

export interface TrainingInput {
  state: TrainingState;
  /** Seule date saisie : l'échéance (obligatoire pour « Formation avec échéance »). */
  expirationDate: string;
  notes: string;
  /** Justificatifs déjà enregistrés que l'on conserve. */
  keptAttachmentIds: string[];
  /** Nouveaux fichiers à enregistrer. */
  newFiles: File[];
}

export type TrainingErrors = { expirationDate?: string; files?: string };

export function validateTrainingInput(input: TrainingInput): TrainingErrors {
  const e: TrainingErrors = {};
  if (input.state === "avec_echeance") {
    if (!input.expirationDate) e.expirationDate = "La date d'échéance est obligatoire pour une formation avec échéance.";
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(input.expirationDate)) e.expirationDate = "Date d'échéance invalide.";
  }
  for (const file of input.newFiles) {
    const message = validateAttachmentFile(file);
    if (message) {
      e.files = `${file.name} : ${message}`;
      break;
    }
  }
  return e;
}

export async function saveTraining(personId: string, categoryId: string, input: TrainingInput): Promise<PersonTraining> {
  if (!findTrainingCategory(categoryId)) throw new PersonnelError("Rubrique inconnue.");
  if (!personnelCollection.items().some((p) => p.id === personId)) throw new PersonnelError("Fiche introuvable.");
  const errors = validateTrainingInput(input);
  const first = errors.expirationDate ?? errors.files;
  if (first) throw new PersonnelError(first);

  const previous = indexTrainings(trainingsCollection.items()).get(trainingKey(personId, categoryId));
  const previousIds = previous?.attachmentIds ?? [];
  const kept = input.keptAttachmentIds.filter((id) => previousIds.includes(id));

  // 1. Fichiers dans IndexedDB ; en cas d'échec, ceux déjà copiés sont supprimés.
  const created: Attachment[] = [];
  let training: PersonTraining;
  let removed: string[];
  try {
    for (const file of input.newFiles) {
      const id = await saveFile(file, "just");
      created.push({ id, fileName: file.name, mimeType: file.type, size: file.size, createdAt: new Date().toISOString() });
    }

    // 2. Écriture atomique du suivi et des métadonnées des justificatifs.
    const now = new Date().toISOString();
    training = {
      id: previous?.id ?? trainingId(personId, categoryId),
      personId,
      categoryId,
      state: input.state,
      expirationDate: input.state === "avec_echeance" ? input.expirationDate : null,
      attachmentIds: [...kept, ...created.map((a) => a.id)],
      notes: input.notes.trim(),
      updatedAt: now,
    };
    removed = previousIds.filter((id) => !kept.includes(id));
    const trainings = trainingsCollection.items().filter((t) => !(t.personId === personId && t.categoryId === categoryId));
    const attachments = personnelAttachmentsCollection.items().filter((a) => !removed.includes(a.id));
    commit([
      change(trainingsCollection, [...trainings, training]),
      change(personnelAttachmentsCollection, [...attachments, ...created]),
    ]);
  } catch (error) {
    for (const a of created) await deleteImage(a.id);
    throw error;
  }
  // 3. Les fichiers retirés ne sont supprimés qu'une fois l'enregistrement réussi.
  await deleteFilesIfUnused(removed);
  return training;
}

/** Nombre total de rubriques (contrôle de cohérence). */
export const TRAINING_COUNT = TRAINING_CATEGORIES.length;
