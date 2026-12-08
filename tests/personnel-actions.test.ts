import { beforeEach, describe, expect, it, vi } from "vitest";

// IndexedDB n'existe pas sous Node : les fichiers sont simulés en mémoire.
const files = vi.hoisted(() => ({ stored: new Map<string, File>(), failOn: null as string | null, next: 0 }));
vi.mock("@/lib/image-db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/image-db")>();
  return {
    ...actual,
    saveFile: vi.fn(async (file: File) => {
      if (files.failOn === file.name) throw new Error("Espace de stockage du navigateur insuffisant.");
      const id = `just-${++files.next}`;
      files.stored.set(id, file);
      return id;
    }),
    deleteImage: vi.fn(async (id: string | null) => {
      if (id) files.stored.delete(id);
    }),
  };
});

import { TRAINING_CATEGORIES } from "@/data/training-categories";
import {
  CinConflictError,
  PersonnelError,
  moveToTrash,
  restorePerson,
  savePerson,
  saveTraining,
  type PersonInput,
} from "@/lib/personnel/personnel-actions";
import { isActive, trainingKey, indexTrainings } from "@/lib/personnel/personnel-logic";
import { STORAGE_KEYS } from "@/lib/storage/keys";
import { personnelAttachmentsCollection, personnelCollection, trainingsCollection } from "@/lib/stores";
import { resetStorage } from "./helpers";

const pdf = (name: string) => new File(["%PDF-1.4 démo"], name, { type: "application/pdf" });
const input = (over: Partial<PersonInput> = {}): PersonInput => ({
  firstName: "Aya",
  lastName: "Test",
  cin: "TEST001",
  jobTitle: "Ouvrier",
  company: "GMC",
  siteId: "Chantier Nord – Démo",
  ...over,
});
const trainingOf = (personId: string, categoryId: string) => indexTrainings(trainingsCollection.items()).get(trainingKey(personId, categoryId));

beforeEach(() => {
  files.stored.clear();
  files.failOn = null;
  // Module Personnel vide (pas de graine) pour des tests indépendants.
  resetStorage({ [STORAGE_KEYS.personnel]: [], [STORAGE_KEYS.personnelTrainings]: [], [STORAGE_KEYS.personnelAttachments]: [] });
});

describe("fiches du personnel", () => {
  it("une création initialise les 24 rubriques « À renseigner », sans aptitude présumée", () => {
    const p = savePerson(input());
    expect(p.id).toMatch(/^per-/);
    expect(p.id).not.toContain("TEST001");
    const list = trainingsCollection.items().filter((t) => t.personId === p.id);
    expect(list).toHaveLength(24);
    expect(new Set(list.map((t) => t.categoryId))).toEqual(new Set(TRAINING_CATEGORIES.map((c) => c.id)));
    expect(list.every((t) => t.state === "a_renseigner" && t.expirationDate === null && t.attachmentIds.length === 0)).toBe(true);
  });

  it("refuse une CIN déjà active (comparaison normalisée)", () => {
    savePerson(input());
    expect(() => savePerson(input({ firstName: "Autre", cin: " test-001 " }))).toThrow(/déjà attribuée/);
    expect(personnelCollection.items()).toHaveLength(1);
  });

  it("refuse les champs obligatoires vides", () => {
    expect(() => savePerson(input({ lastName: " " }))).toThrow(PersonnelError);
  });

  it("une modification conserve les rubriques et les justificatifs", async () => {
    const p = savePerson(input());
    await saveTraining(p.id, "accueil-hse", { state: "avec_echeance", expirationDate: "2027-01-15", notes: "", keptAttachmentIds: [], newFiles: [pdf("a.pdf")] });
    const edited = savePerson(input({ jobTitle: "Chef d'équipe", lastName: "Renommé" }), p);
    expect(edited.id).toBe(p.id);
    expect(trainingOf(p.id, "accueil-hse")).toMatchObject({ state: "avec_echeance", expirationDate: "2027-01-15" });
    expect(trainingOf(p.id, "accueil-hse")!.attachmentIds).toHaveLength(1);
    expect(trainingsCollection.items().filter((t) => t.personId === p.id)).toHaveLength(24);
  });
});

describe("rubriques et justificatifs", () => {
  it("l'échéance est obligatoire pour une formation avec échéance", async () => {
    const p = savePerson(input());
    await expect(saveTraining(p.id, "espace-clos", { state: "avec_echeance", expirationDate: "", notes: "", keptAttachmentIds: [], newFiles: [] })).rejects.toThrow(
      /obligatoire/,
    );
    expect(trainingOf(p.id, "espace-clos")!.state).toBe("a_renseigner");
  });

  it("aucune date conservée hors « Formation avec échéance »", async () => {
    const p = savePerson(input());
    await saveTraining(p.id, "outillage", { state: "ok_sans_echeance", expirationDate: "2027-01-01", notes: " ok ", keptAttachmentIds: [], newFiles: [] });
    expect(trainingOf(p.id, "outillage")).toMatchObject({ state: "ok_sans_echeance", expirationDate: null, notes: "ok" });
  });

  it("plusieurs justificatifs : métadonnées dans LocalStorage, fichiers dans IndexedDB", async () => {
    const p = savePerson(input());
    await saveTraining(p.id, "travaux-hauteur", {
      state: "avec_echeance",
      expirationDate: "2027-03-01",
      notes: "",
      keptAttachmentIds: [],
      newFiles: [pdf("attestation.pdf"), new File(["img"], "carte.png", { type: "image/png" })],
    });
    const t = trainingOf(p.id, "travaux-hauteur")!;
    expect(t.attachmentIds).toHaveLength(2);
    const meta = personnelAttachmentsCollection.items();
    expect(meta.map((a) => [a.fileName, a.mimeType])).toEqual([
      ["attestation.pdf", "application/pdf"],
      ["carte.png", "image/png"],
    ]);
    expect(meta[0].size).toBeGreaterThan(0);
    expect(files.stored.size).toBe(2);
    // Rien n'est stocké en Base64 dans LocalStorage.
    expect(JSON.stringify(trainingsCollection.items())).not.toContain("PDF-1.4");

    // Retrait d'un justificatif : métadonnées et fichier supprimés après l'enregistrement.
    await saveTraining(p.id, "travaux-hauteur", { state: "avec_echeance", expirationDate: "2027-03-01", notes: "", keptAttachmentIds: [t.attachmentIds[1]], newFiles: [] });
    expect(trainingOf(p.id, "travaux-hauteur")!.attachmentIds).toEqual([t.attachmentIds[1]]);
    expect(personnelAttachmentsCollection.items().map((a) => a.fileName)).toEqual(["carte.png"]);
    expect(files.stored.has(t.attachmentIds[0])).toBe(false);
  });

  it("un échec d'enregistrement de fichier ne laisse aucune donnée incohérente", async () => {
    const p = savePerson(input());
    files.failOn = "deuxieme.pdf";
    await expect(
      saveTraining(p.id, "cadenassage", { state: "ok_sans_echeance", expirationDate: "", notes: "", keptAttachmentIds: [], newFiles: [pdf("premier.pdf"), pdf("deuxieme.pdf")] }),
    ).rejects.toThrow(/insuffisant/);
    expect(files.stored.size).toBe(0);
    expect(trainingOf(p.id, "cadenassage")).toMatchObject({ state: "a_renseigner", attachmentIds: [] });
    expect(personnelAttachmentsCollection.items()).toEqual([]);
  });

  it("refuse un format non accepté", async () => {
    const p = savePerson(input());
    await expect(
      saveTraining(p.id, "cadenassage", { state: "manquant", expirationDate: "", notes: "", keptAttachmentIds: [], newFiles: [new File(["x"], "a.gif", { type: "image/gif" })] }),
    ).rejects.toThrow(/Format non accepté/);
  });
});

describe("corbeille", () => {
  it("la suppression est réversible et conserve rubriques, échéances et justificatifs", async () => {
    const p = savePerson(input());
    await saveTraining(p.id, "accueil-hse", { state: "avec_echeance", expirationDate: "2027-02-01", notes: "note", keptAttachmentIds: [], newFiles: [pdf("accueil.pdf")] });
    const before = trainingsCollection.items().filter((t) => t.personId === p.id);

    moveToTrash(p);
    const trashed = personnelCollection.items().find((x) => x.id === p.id)!;
    expect(trashed.deletedAt).not.toBeNull();
    expect(personnelCollection.items().filter(isActive)).toHaveLength(0);
    expect(trainingsCollection.items().filter((t) => t.personId === p.id)).toEqual(before);
    expect(files.stored.size).toBe(1);

    const restored = restorePerson(trashed);
    expect(restored.id).toBe(p.id);
    expect(restored.deletedAt).toBeNull();
    expect(trainingsCollection.items().filter((t) => t.personId === p.id)).toEqual(before);
    expect(personnelAttachmentsCollection.items()).toHaveLength(1);
  });

  it("une CIN reprise par une fiche active bloque la restauration sans rien écraser", () => {
    const p = savePerson(input());
    moveToTrash(p);
    const other = savePerson(input({ firstName: "Nouvelle", cin: "TEST001" }));
    const trashed = personnelCollection.items().find((x) => x.id === p.id)!;
    expect(() => restorePerson(trashed)).toThrow(CinConflictError);
    expect(personnelCollection.items().find((x) => x.id === p.id)!.deletedAt).not.toBeNull();
    expect(personnelCollection.items().find((x) => x.id === other.id)).toMatchObject({ cin: "TEST001", deletedAt: null });

    // Restauration avec une CIN corrigée.
    const fixed = savePerson(input({ cin: "TEST002" }), trashed, { restore: true });
    expect(fixed).toMatchObject({ id: p.id, cin: "TEST002", deletedAt: null });
  });
});
