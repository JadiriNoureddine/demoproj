import { beforeEach, describe, expect, it } from "vitest";
import { EXCAVATOR_TEMPLATE_ID, findChecklistTemplate } from "@/data/checklists";
import { SEED_EXCAVATOR_ID } from "@/data/equipment-seed";
import { SEED_PERSON_IDS, buildPersonnelSeed } from "@/data/personnel-seed";
import { saveInspection } from "@/lib/equipment/equipment-actions";
import { resetDemoData } from "@/lib/observations-store";
import { moveToTrash, savePerson } from "@/lib/personnel/personnel-actions";
import { responsibleLabel, trainingStatus } from "@/lib/personnel/personnel-logic";
import { CURRENT_SCHEMA_VERSION, resetBootstrap } from "@/lib/storage/bootstrap";
import { invalidateAll } from "@/lib/storage/collection";
import { STORAGE_KEYS } from "@/lib/storage/keys";
import { kvGet } from "@/lib/storage/kv";
import { sanitizeObservation } from "@/lib/storage/sanitize";
import {
  equipmentCollection,
  inspectionsCollection,
  observationsCollection,
  personnelAttachmentsCollection,
  personnelCollection,
  trainingsCollection,
} from "@/lib/stores";
import { resetStorage } from "./helpers";

function reload() {
  resetBootstrap();
  invalidateAll();
}

/** Capture des clés v1.1.0 telles qu'un navigateur les contient après utilisation. */
function v110Storage() {
  resetStorage();
  observationsCollection.items(); // initialisation complète (v1.0 + v1.1 + v1.2)
  const keys = [STORAGE_KEYS.observations, STORAGE_KEYS.equipment, STORAGE_KEYS.equipmentDocuments, STORAGE_KEYS.inspections];
  const data = Object.fromEntries(keys.map((k) => [k, kvGet(k)!]));
  return { ...data, [STORAGE_KEYS.meta]: { schemaVersion: 2, equipmentSeeded: true } };
}

describe("mise à niveau v1.1.0 → v1.2.0", () => {
  let before: Record<string, unknown>;
  beforeEach(() => {
    before = v110Storage();
    resetStorage(before); // navigateur v1.1.0 : aucune clé Personnel
  });

  it("conserve à l'identique observations, matériels, documents et inspections", () => {
    personnelCollection.items();
    for (const key of [STORAGE_KEYS.observations, STORAGE_KEYS.equipment, STORAGE_KEYS.equipmentDocuments, STORAGE_KEYS.inspections]) {
      expect(kvGet(key), key).toBe(before[key]);
    }
    expect(equipmentCollection.items().some((e) => e.id === SEED_EXCAVATOR_ID)).toBe(true);
  });

  it("ajoute le personnel de démonstration une seule fois", () => {
    expect(personnelCollection.items()).toHaveLength(SEED_PERSON_IDS.length);
    expect(trainingsCollection.items()).toHaveLength(SEED_PERSON_IDS.length * 24);
    const meta = JSON.parse(kvGet(STORAGE_KEYS.meta)!);
    expect(meta).toMatchObject({ schemaVersion: CURRENT_SCHEMA_VERSION, equipmentSeeded: true, personnelSeeded: true });

    savePerson({ firstName: "Ajout", lastName: "Utilisateur", cin: "USR001", jobTitle: "Ouvrier", company: "GMC", siteId: "Chantier Sud – Démo" });
    reload();
    reload();
    expect(personnelCollection.items()).toHaveLength(SEED_PERSON_IDS.length + 1);
  });

  it("ne réinitialise jamais un module Personnel vidé par l'utilisateur, même si la méta est perdue", () => {
    resetStorage({ ...before, [STORAGE_KEYS.personnel]: [], [STORAGE_KEYS.meta]: { schemaVersion: 2, equipmentSeeded: true } });
    expect(personnelCollection.items()).toEqual([]);
  });

  it("« Restaurer les données de démonstration » (Observations) ne touche pas au personnel", () => {
    const p = savePerson({ firstName: "Garder", lastName: "Moi", cin: "KEEP01", jobTitle: "Ouvrier", company: "GMC", siteId: "Chantier Nord – Démo" });
    const snapshot = kvGet(STORAGE_KEYS.personnel);
    resetDemoData();
    observationsCollection.items();
    expect(kvGet(STORAGE_KEYS.personnel)).toBe(snapshot);
    expect(personnelCollection.items().some((x) => x.id === p.id)).toBe(true);
  });
});

describe("graine de démonstration", () => {
  it("couvre les 7 statuts affichés, avec des CIN fictives et des échéances relatives au jour d'initialisation", () => {
    const today = "2026-12-08";
    const seed = buildPersonnelSeed(today);
    expect(seed.people.length).toBeGreaterThanOrEqual(12);
    expect(seed.people.length).toBeLessThanOrEqual(15);
    expect(seed.people.every((p) => /^DEMO\d{3}$/.test(p.cin))).toBe(true);
    const labels = new Set(seed.trainings.map((t) => trainingStatus(t, today).label));
    expect([...labels].sort()).toEqual(
      ["À renseigner", "Échéance proche", "Expiré", "Manquant", "Non concerné", "OK sans échéance", "Valide"].sort(),
    );
    // Une rubrique valide peut ne pas avoir de justificatif.
    expect(seed.trainings.some((t) => trainingStatus(t, today).label === "Valide" && t.attachmentIds.length === 0)).toBe(true);
    // Chaque justificatif référencé possède ses métadonnées.
    const ids = new Set(seed.attachments.map((a) => a.id));
    expect(seed.trainings.flatMap((t) => t.attachmentIds).every((id) => ids.has(id))).toBe(true);
    // Répartis sur les 3 chantiers de démonstration.
    expect(new Set(seed.people.map((p) => p.siteId)).size).toBe(3);
  });

  it("premier lancement : personnel, rubriques et métadonnées des justificatifs présents", () => {
    resetStorage();
    expect(personnelCollection.items()).toHaveLength(SEED_PERSON_IDS.length);
    expect(personnelAttachmentsCollection.items().length).toBeGreaterThan(0);
  });
});

describe("affectations historiques", () => {
  beforeEach(() => resetStorage());

  it("une observation v1.1 sans responsibleId reste identique ; l'identifiant facultatif est conservé", () => {
    const legacy = observationsCollection.items().find((o) => o.type === "anomalie")!;
    expect(sanitizeObservation(legacy)).toEqual(legacy);
    expect(sanitizeObservation({ ...legacy, responsibleId: "per-demo-001" })).toMatchObject({ responsibleId: "per-demo-001" });
  });

  it("renommer ou supprimer une personne ne modifie pas les inspections et observations enregistrées", async () => {
    const person = personnelCollection.items().find((p) => p.siteId === "Parc Éolien de Boujmil")!;
    const label = responsibleLabel(person);
    const template = findChecklistTemplate(EXCAVATOR_TEMPLATE_ID)!;
    const excavator = equipmentCollection.items().find((e) => e.id === SEED_EXCAVATOR_ID)!;
    const { inspection, observationIds } = await saveInspection(excavator, {
      submissionKey: "test-historique",
      inspectionDate: excavator.lastInspectionDate ?? excavator.firstInspectionDate,
      responsible: label,
      responsibleId: person.id,
      correctionDeadline: "2099-01-01",
      checkpoints: template.checkpoints.map((c, i) => ({
        checkpointId: c.id,
        result: i === 0 ? "non_conforme" : "conforme",
        description: i === 0 ? "Constat de test" : "",
        domain: "Sécurité (SOR)",
        priority: "Modérée",
        photo: { kind: "none" },
      })),
    });
    expect(inspection).toMatchObject({ responsible: label, responsibleId: person.id });
    expect(observationIds).toHaveLength(1);

    savePerson({ ...person, firstName: "Renommé" }, person);
    moveToTrash(personnelCollection.items().find((p) => p.id === person.id)!);
    reload();

    const obs = observationsCollection.items().find((o) => o.id === observationIds[0])!;
    expect(obs).toMatchObject({ responsible: label, responsibleId: person.id });
    expect(inspectionsCollection.items().find((i) => i.id === inspection.id)).toMatchObject({ responsible: label, responsibleId: person.id });
  });
});
