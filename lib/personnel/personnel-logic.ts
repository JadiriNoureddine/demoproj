/**
 * Logique pure du module Personnel (sans accès au navigateur) : normalisation, recherche,
 * unicité de la CIN, index des rubriques et statuts calculés.
 */
import { TRAINING_CATEGORIES } from "@/data/training-categories";
import { expiryStatus, type ExpiryStatus, type StatusTone } from "@/lib/expiration";
import type { Person, PersonTraining } from "@/types/personnel";

/** Minuscules, sans accents ni espaces superflus : base des recherches. */
export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** CIN comparable : majuscules, sans accents, espaces, tirets ni ponctuation. « ab-12 3 » → « AB123 ». */
export function normalizeCin(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export function fullName(p: Pick<Person, "firstName" | "lastName">): string {
  return `${p.firstName} ${p.lastName}`.trim();
}

/** Libellé de la colonne « Nom & prénom ». */
export function matrixName(p: Pick<Person, "firstName" | "lastName">): string {
  return `${p.lastName} ${p.firstName}`.trim();
}

/** Libellé enregistré comme responsable dans les observations et inspections. */
export function responsibleLabel(p: Pick<Person, "firstName" | "lastName" | "jobTitle">): string {
  return p.jobTitle ? `${fullName(p)} — ${p.jobTitle}` : fullName(p);
}

export const isActive = (p: Person) => p.deletedAt === null;

/** Recherche insensible à la casse et aux accents (nom, prénom, CIN, fonction, entreprise). */
export function matchesSearch(p: Person, query: string): boolean {
  const q = normalizeText(query);
  if (!q) return true;
  const haystack = normalizeText([p.lastName, p.firstName, p.lastName, p.cin, p.jobTitle, p.company].join(" "));
  if (q.split(" ").every((part) => haystack.includes(part))) return true;
  // CIN saisie avec ou sans séparateurs.
  const cinQuery = normalizeCin(query);
  return cinQuery.length >= 3 && normalizeCin(p.cin).includes(cinQuery);
}

/** Personne active ayant déjà cette CIN (comparaison normalisée), hors `exceptId`. */
export function findActiveCinOwner(people: Person[], cin: string, exceptId?: string): Person | undefined {
  const target = normalizeCin(cin);
  if (!target) return undefined;
  return people.find((p) => isActive(p) && p.id !== exceptId && normalizeCin(p.cin) === target);
}

/** Fiche dans la corbeille ayant cette CIN (pour avertir lors d'une création). */
export function findDeletedCinOwner(people: Person[], cin: string, exceptId?: string): Person | undefined {
  const target = normalizeCin(cin);
  if (!target) return undefined;
  return people.find((p) => !isActive(p) && p.id !== exceptId && normalizeCin(p.cin) === target);
}

/** Identifiant déterministe : un seul suivi par couple personne / rubrique. */
export function trainingId(personId: string, categoryId: string): string {
  return `tr-${personId}-${categoryId}`;
}

export function trainingKey(personId: string, categoryId: string): string {
  return `${personId}::${categoryId}`;
}

/** Index des suivis par couple personne / rubrique (le dernier enregistrement l'emporte). */
export function indexTrainings(trainings: PersonTraining[]): Map<string, PersonTraining> {
  const map = new Map<string, PersonTraining>();
  for (const t of trainings) map.set(trainingKey(t.personId, t.categoryId), t);
  return map;
}

/** Les 24 rubriques d'une nouvelle personne, toutes « À renseigner » (aucune aptitude présumée). */
export function initialTrainings(personId: string, now: string): PersonTraining[] {
  return TRAINING_CATEGORIES.map((c) => ({
    id: trainingId(personId, c.id),
    personId,
    categoryId: c.id,
    state: "a_renseigner",
    expirationDate: null,
    attachmentIds: [],
    notes: "",
    updatedAt: now,
  }));
}

/**
 * Statut affiché d'une rubrique, calculé à chaque affichage (jamais stocké) :
 * - « Formation avec échéance » : Valide (> 10 j), Échéance proche (0 à 10 j), Expiré ;
 * - Manquant (rouge), OK sans échéance (vert), Non concerné et À renseigner (gris).
 * Une rubrique absente est traitée comme « À renseigner ».
 */
export function trainingStatus(training: Pick<PersonTraining, "state" | "expirationDate"> | undefined, today: string): ExpiryStatus {
  switch (training?.state) {
    case "non_concerne":
      return { tone: "grey", label: "Non concerné", daysRemaining: null };
    case "manquant":
      return { tone: "red", label: "Manquant", daysRemaining: null };
    case "ok_sans_echeance":
      return { tone: "green", label: "OK sans échéance", daysRemaining: null };
    case "avec_echeance":
      return expiryStatus(training.expirationDate, today);
    default:
      return { tone: "grey", label: "À renseigner", daysRemaining: null };
  }
}

export type TrainingSummary = Record<StatusTone, number>;

/** Répartition des 24 rubriques d'une personne par couleur. */
export function summarizeTrainings(personId: string, index: Map<string, PersonTraining>, today: string): TrainingSummary {
  const summary: TrainingSummary = { green: 0, orange: 0, red: 0, grey: 0 };
  for (const c of TRAINING_CATEGORIES) summary[trainingStatus(index.get(trainingKey(personId, c.id)), today).tone] += 1;
  return summary;
}

/** « Aucun justificatif », « 1 justificatif », « 3 justificatifs ». */
export function attachmentsLabel(count: number): string {
  if (count <= 0) return "Aucun justificatif";
  return count === 1 ? "1 justificatif" : `${count} justificatifs`;
}

/** Tri alphabétique par nom puis prénom (ordre français). */
export function comparePeople(a: Person, b: Person): number {
  return matrixName(a).localeCompare(matrixName(b), "fr", { sensitivity: "base" });
}
