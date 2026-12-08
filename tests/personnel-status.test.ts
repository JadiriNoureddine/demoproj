import { describe, expect, it } from "vitest";
import { TRAINING_CATEGORIES } from "@/data/training-categories";
import { expiryStatus } from "@/lib/expiration";
import {
  attachmentsLabel,
  indexTrainings,
  initialTrainings,
  matchesSearch,
  normalizeCin,
  summarizeTrainings,
  trainingStatus,
} from "@/lib/personnel/personnel-logic";
import type { Person } from "@/types/personnel";

const TODAY = "2026-10-02";
const due = (expirationDate: string | null) => trainingStatus({ state: "avec_echeance", expirationDate }, TODAY);

describe("statut des rubriques (jours calendaires)", () => {
  it("formation avec échéance : vert au-delà de 10 jours", () => {
    expect(due("2026-10-13")).toMatchObject({ tone: "green", label: "Valide", daysRemaining: 11 });
  });

  it("orange de 0 à 10 jours inclus", () => {
    expect(due("2026-10-12")).toMatchObject({ tone: "orange", label: "Échéance proche", daysRemaining: 10 });
    expect(due("2026-10-02")).toMatchObject({ tone: "orange", daysRemaining: 0 });
  });

  it("rouge dès le lendemain de l'échéance", () => {
    expect(due("2026-10-01")).toMatchObject({ tone: "red", label: "Expiré", daysRemaining: -1 });
  });

  it("aucune date n'est inventée : sans échéance saisie, la rubrique reste à renseigner", () => {
    expect(due(null)).toMatchObject({ tone: "grey", label: "À renseigner" });
  });

  it("états explicites", () => {
    expect(trainingStatus({ state: "manquant", expirationDate: null }, TODAY)).toMatchObject({ tone: "red", label: "Manquant" });
    expect(trainingStatus({ state: "ok_sans_echeance", expirationDate: null }, TODAY)).toMatchObject({ tone: "green", label: "OK sans échéance" });
    expect(trainingStatus({ state: "non_concerne", expirationDate: null }, TODAY)).toMatchObject({ tone: "grey", label: "Non concerné" });
    expect(trainingStatus({ state: "a_renseigner", expirationDate: null }, TODAY)).toMatchObject({ tone: "grey", label: "À renseigner" });
    expect(trainingStatus(undefined, TODAY)).toMatchObject({ tone: "grey", label: "À renseigner" });
  });

  it("un changement d'heure ne décale pas le calcul", () => {
    // Passage à l'heure d'été européenne le 29/03/2026 : la journée ne compte que 23 heures.
    expect(expiryStatus("2026-03-30", "2026-03-28").daysRemaining).toBe(2);
    expect(expiryStatus("2026-11-02", "2026-10-24").daysRemaining).toBe(9);
  });

  it("le statut d'échéance est indépendant de la présence d'un justificatif", () => {
    expect(due("2027-01-01").tone).toBe("green");
    expect(attachmentsLabel(0)).toBe("Aucun justificatif");
    expect(attachmentsLabel(1)).toBe("1 justificatif");
    expect(attachmentsLabel(3)).toBe("3 justificatifs");
  });

  it("synthèse : les 24 rubriques d'une nouvelle personne sont grises (à renseigner)", () => {
    const index = indexTrainings(initialTrainings("p1", "now"));
    expect(summarizeTrainings("p1", index, TODAY)).toEqual({ green: 0, orange: 0, red: 0, grey: 24 });
  });
});

describe("les 24 rubriques", () => {
  it("sont dans l'ordre de référence, avec des identifiants stables et uniques", () => {
    expect(TRAINING_CATEGORIES.map((c) => c.label)).toEqual([
      "Certificat d'aptitude médical délivré par un médecin de travail",
      "Conduite défensive",
      "Formation équipement mobile",
      "Habilitation de conduite engin / camion",
      "Accueil HSE",
      "Processus de permis de travail et JSA",
      "Espace clos",
      "Opération de levage",
      "Procédure de gestion des EPI",
      "Environnement",
      "Travaux en hauteur",
      "Travail à chaud",
      "Travaux électriques",
      "Élingueur",
      "Signaleur",
      "Outillage",
      "Excavation et terrassement",
      "Équipements mobiles",
      "Cadenassage",
      "Lutte contre l'incendie",
      "Matières dangereuses",
      "Brancardage et relevage (Ambulancier)",
      "Sauvetage secourisme au travail",
      "Formation d'analyse des risques TOPO",
    ]);
    expect(new Set(TRAINING_CATEGORIES.map((c) => c.id)).size).toBe(24);
    expect(TRAINING_CATEGORIES.map((c) => c.displayOrder)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
  });

  it("« Formation équipement mobile » et « Équipements mobiles » restent distinctes", () => {
    const ids = TRAINING_CATEGORIES.filter((c) => /quipement.* mobile/i.test(c.label)).map((c) => c.id);
    expect(ids).toEqual(["formation-equipement-mobile", "equipements-mobiles"]);
  });
});

describe("recherche et CIN", () => {
  const person: Person = {
    id: "p1",
    firstName: "Soukaïna",
    lastName: "Naji",
    cin: "DEMO012",
    jobTitle: "Responsable HSE",
    company: "Électricité Démo SARL",
    siteId: "Chantier Sud – Démo",
    createdAt: "",
    updatedAt: "",
    deletedAt: null,
  };

  it("insensible à la casse et aux accents", () => {
    for (const q of ["soukaina", "SOUKAÏNA naji", "naji souk", "electricite", "responsable hse", "demo012", "", "  "]) {
      expect(matchesSearch(person, q), q).toBe(true);
    }
    expect(matchesSearch(person, "Kettani")).toBe(false);
  });

  it("CIN normalisée : casse, espaces et tirets ignorés", () => {
    expect(normalizeCin(" demo-012 ")).toBe("DEMO012");
    expect(matchesSearch(person, "DEMO 012")).toBe(true);
  });
});
