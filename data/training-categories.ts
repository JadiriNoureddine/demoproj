/**
 * Les 24 rubriques de formation et d'habilitation suivies pour chaque personne, dans l'ordre
 * d'affichage de la matrice. Les identifiants sont stables : ils sont enregistrés dans les
 * données locales et ne doivent jamais être renommés. Pour modifier un libellé, changez
 * seulement `label`.
 *
 * « Formation équipement mobile » et « Équipements mobiles » sont deux rubriques distinctes.
 */
import type { TrainingCategory } from "@/types/personnel";

export const TRAINING_CATEGORIES: readonly TrainingCategory[] = [
  { id: "aptitude-medicale", label: "Certificat d'aptitude médical délivré par un médecin de travail", displayOrder: 1 },
  { id: "conduite-defensive", label: "Conduite défensive", displayOrder: 2 },
  { id: "formation-equipement-mobile", label: "Formation équipement mobile", displayOrder: 3 },
  { id: "habilitation-conduite-engin", label: "Habilitation de conduite engin / camion", displayOrder: 4 },
  { id: "accueil-hse", label: "Accueil HSE", displayOrder: 5 },
  { id: "permis-travail-jsa", label: "Processus de permis de travail et JSA", displayOrder: 6 },
  { id: "espace-clos", label: "Espace clos", displayOrder: 7 },
  { id: "operation-levage", label: "Opération de levage", displayOrder: 8 },
  { id: "gestion-epi", label: "Procédure de gestion des EPI", displayOrder: 9 },
  { id: "environnement", label: "Environnement", displayOrder: 10 },
  { id: "travaux-hauteur", label: "Travaux en hauteur", displayOrder: 11 },
  { id: "travail-chaud", label: "Travail à chaud", displayOrder: 12 },
  { id: "travaux-electriques", label: "Travaux électriques", displayOrder: 13 },
  { id: "elingueur", label: "Élingueur", displayOrder: 14 },
  { id: "signaleur", label: "Signaleur", displayOrder: 15 },
  { id: "outillage", label: "Outillage", displayOrder: 16 },
  { id: "excavation-terrassement", label: "Excavation et terrassement", displayOrder: 17 },
  { id: "equipements-mobiles", label: "Équipements mobiles", displayOrder: 18 },
  { id: "cadenassage", label: "Cadenassage", displayOrder: 19 },
  { id: "lutte-incendie", label: "Lutte contre l'incendie", displayOrder: 20 },
  { id: "matieres-dangereuses", label: "Matières dangereuses", displayOrder: 21 },
  { id: "brancardage-relevage", label: "Brancardage et relevage (Ambulancier)", displayOrder: 22 },
  { id: "sauvetage-secourisme", label: "Sauvetage secourisme au travail", displayOrder: 23 },
  { id: "analyse-risques-topo", label: "Formation d'analyse des risques TOPO", displayOrder: 24 },
].sort((a, b) => a.displayOrder - b.displayOrder);

export const TRAINING_CATEGORY_IDS: readonly string[] = TRAINING_CATEGORIES.map((c) => c.id);

export function findTrainingCategory(id: string): TrainingCategory | undefined {
  return TRAINING_CATEGORIES.find((c) => c.id === id);
}
