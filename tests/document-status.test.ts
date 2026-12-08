import { describe, expect, it } from "vitest";
import { diffCalendarDays } from "@/lib/dates";
import { documentStatus, equipmentMatchesDocumentFilter } from "@/lib/equipment/documents";
import type { DocumentState, Equipment, EquipmentDocument } from "@/types/equipment";

const TODAY = "2026-12-08";

function doc(state: DocumentState, expirationDate: string | null = null): EquipmentDocument {
  return {
    id: "d",
    equipmentId: "e",
    documentType: "assurance",
    state,
    reference: "",
    issueDate: null,
    expirationDate,
    attachmentId: null,
    attachmentName: null,
    attachmentType: null,
    notes: "",
    updatedAt: "",
  };
}

describe("diffCalendarDays", () => {
  it("compte des jours calendaires, y compris aux changements d'heure et de mois", () => {
    expect(diffCalendarDays("2026-12-08", "2026-12-18")).toBe(10);
    expect(diffCalendarDays("2026-03-28", "2026-03-30")).toBe(2); // passage à l'heure d'été (Europe)
    expect(diffCalendarDays("2026-10-24", "2026-10-26")).toBe(2); // passage à l'heure d'hiver
    expect(diffCalendarDays("2026-12-31", "2027-01-01")).toBe(1);
    expect(diffCalendarDays("2026-12-08", "2026-12-07")).toBe(-1);
  });
});

describe("documentStatus", () => {
  it("vert au-delà de 10 jours", () => {
    expect(documentStatus(doc("avec_echeance", "2026-12-19"), TODAY)).toMatchObject({ tone: "green", label: "Valide", daysRemaining: 11 });
  });
  it("orange de 0 à 10 jours inclus", () => {
    expect(documentStatus(doc("avec_echeance", "2026-12-18"), TODAY).tone).toBe("orange");
    expect(documentStatus(doc("avec_echeance", "2026-12-09"), TODAY).tone).toBe("orange");
    expect(documentStatus(doc("avec_echeance", TODAY), TODAY)).toMatchObject({ tone: "orange", daysRemaining: 0 });
  });
  it("rouge si expiré (dès le lendemain de l'échéance) ou manquant", () => {
    expect(documentStatus(doc("avec_echeance", "2026-12-07"), TODAY)).toMatchObject({ tone: "red", label: "Expiré", daysRemaining: -1 });
    expect(documentStatus(doc("manquant"), TODAY)).toMatchObject({ tone: "red", label: "Manquant" });
  });
  it("vert pour un document sans échéance", () => {
    expect(documentStatus(doc("sans_echeance"), TODAY)).toMatchObject({ tone: "green", label: "Sans échéance" });
  });
  it("gris si non applicable, non renseigné ou sans date (aucune date inventée)", () => {
    expect(documentStatus(doc("non_applicable"), TODAY).tone).toBe("grey");
    expect(documentStatus(doc("a_renseigner"), TODAY).tone).toBe("grey");
    expect(documentStatus(undefined, TODAY)).toMatchObject({ tone: "grey", label: "À renseigner" });
    expect(documentStatus(doc("avec_echeance", null), TODAY)).toMatchObject({ tone: "grey", label: "À renseigner" });
  });
  it("le filtre Documents retient un matériel ayant au moins un document de la couleur demandée", () => {
    const e = { id: "e" } as Equipment;
    const docs = [doc("avec_echeance", "2026-12-12")];
    expect(equipmentMatchesDocumentFilter(e, docs, "orange", TODAY)).toBe(true);
    expect(equipmentMatchesDocumentFilter(e, docs, "red", TODAY)).toBe(false);
    // Les autres types (non saisis) sont « à renseigner » (gris).
    expect(equipmentMatchesDocumentFilter(e, docs, "grey", TODAY)).toBe(true);
    expect(equipmentMatchesDocumentFilter(e, docs, "", TODAY)).toBe(true);
  });
});
