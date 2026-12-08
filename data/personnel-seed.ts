/**
 * Personnel fictif de démonstration (v1.2.0). Noms, CIN (« DEMO001 »…) et justificatifs
 * sont inventés ; aucun document médical ou d'identité réel n'est utilisé.
 * Les échéances sont calculées par rapport au jour de la première initialisation,
 * puis enregistrées : elles ne sont jamais recalculées ni écrasées ensuite.
 */
import { TRAINING_CATEGORIES } from "@/data/training-categories";
import { addDays } from "@/lib/dates";
import { trainingId } from "@/lib/personnel/personnel-logic";
import type { Site } from "@/types/observation";
import type { Attachment, Person, PersonTraining, TrainingState } from "@/types/personnel";

const BOUJMIL: Site = "Parc Éolien de Boujmil";
const NORD: Site = "Chantier Nord – Démo";
const SUD: Site = "Chantier Sud – Démo";

/** [nom, prénom, fonction, entreprise, chantier] */
const PEOPLE: Array<[string, string, string, string, Site]> = [
  ["Benjelloun", "Rachid", "Chef de chantier", "GMC", BOUJMIL],
  ["Ouali", "Fatima Zahra", "Responsable HSE", "GMC", BOUJMIL],
  ["Kettani", "Youness", "Conducteur d'engin", "GMC", BOUJMIL],
  ["Lahlou", "Saïd", "Ouvrier", "Atlas BTP Démo", BOUJMIL],
  ["Sqalli", "Hajar", "Technicien supérieur", "GMC", BOUJMIL],
  ["Zerouali", "Anas", "Électricien", "Électricité Démo SARL", BOUJMIL],
  ["Filali", "Meryem", "Technicien laboratoire", "GMC", BOUJMIL],
  ["Bouzidi", "Khalid", "Grutier", "Levage Démo", BOUJMIL],
  ["Amraoui", "Ilyas", "Ouvrier", "Atlas BTP Démo", NORD],
  ["Cherkaoui", "Zineb", "Topographe", "GMC", NORD],
  ["Haddou", "Brahim", "Conducteur d'engin", "GMC", NORD],
  ["Naji", "Soukaïna", "Responsable HSE", "GMC", SUD],
  ["Rami", "Tarik", "Chef d'équipe", "Atlas BTP Démo", SUD],
  ["Talbi", "Ayoub", "Ouvrier", "GMC", SUD],
];

export const SEED_PERSON_IDS = PEOPLE.map((_, i) => `per-demo-${String(i + 1).padStart(3, "0")}`);

interface SeedCell {
  state: TrainingState;
  /** Décalage en jours par rapport au jour d'initialisation (formations avec échéance). */
  offset?: number;
}

/** Répartition déterministe couvrant les 7 statuts affichés. */
function seedCell(i: number, j: number): SeedCell {
  // Aptitude médicale et accueil HSE : toujours suivis avec une échéance.
  if (j === 0) {
    if (i === 2) return { state: "avec_echeance", offset: 4 }; // échéance proche
    if (i === 7) return { state: "avec_echeance", offset: -12 }; // expiré
    if (i === 13) return { state: "a_renseigner" };
    return { state: "avec_echeance", offset: 120 + i * 9 };
  }
  if (j === 4) {
    if (i === 10) return { state: "avec_echeance", offset: 0 }; // échéance aujourd'hui
    return { state: "avec_echeance", offset: 200 + i * 5 };
  }
  const k = (i * 5 + j * 7) % 14;
  if (k <= 4) return { state: "avec_echeance", offset: 40 + ((i * 31 + j * 17) % 300) };
  if (k === 5) return { state: "avec_echeance", offset: (i + j) % 11 };
  if (k === 6) return { state: "avec_echeance", offset: -(3 + ((i * 7 + j) % 40)) };
  if (k === 7) return { state: "manquant" };
  if (k <= 9) return { state: "ok_sans_echeance" };
  if (k <= 11) return { state: "non_concerne" };
  return { state: "a_renseigner" };
}

export interface PersonnelSeed {
  people: Person[];
  trainings: PersonTraining[];
  attachments: Attachment[];
}

export function buildPersonnelSeed(today: string): PersonnelSeed {
  const createdAt = `${today}T07:30:00.000Z`;
  const people: Person[] = PEOPLE.map(([lastName, firstName, jobTitle, company, siteId], i) => ({
    id: SEED_PERSON_IDS[i],
    firstName,
    lastName,
    cin: `DEMO${String(i + 1).padStart(3, "0")}`,
    jobTitle,
    company,
    siteId,
    createdAt,
    updatedAt: createdAt,
    deletedAt: null,
  }));

  const trainings: PersonTraining[] = [];
  const attachments: Attachment[] = [];
  people.forEach((person, i) => {
    TRAINING_CATEGORIES.forEach((category, j) => {
      const cell = seedCell(i, j);
      const documented = cell.state === "avec_echeance" || cell.state === "ok_sans_echeance";
      // Environ un justificatif sur deux : une rubrique valide peut rester « Aucun justificatif ».
      const files = documented ? ((i + j) % 2 === 0 ? 1 : (i * j) % 7 === 3 ? 2 : 0) : 0;
      const attachmentIds = Array.from({ length: files }, (_, n) => `demo:justificatif-demo#${person.id}-${category.id}-${n + 1}`);
      attachmentIds.forEach((id, n) =>
        attachments.push({
          id,
          fileName: `justificatif-${category.id}${n ? `-${n + 1}` : ""}-demo.pdf`,
          mimeType: "application/pdf",
          size: 1191,
          createdAt,
        }),
      );
      trainings.push({
        id: trainingId(person.id, category.id),
        personId: person.id,
        categoryId: category.id,
        state: cell.state,
        expirationDate: cell.state === "avec_echeance" ? addDays(today, cell.offset ?? 0) : null,
        attachmentIds,
        notes: cell.state === "manquant" ? "Justificatif demandé à l'entreprise (exemple de démonstration)." : "",
        updatedAt: createdAt,
      });
    });
  });
  return { people, trainings, attachments };
}
