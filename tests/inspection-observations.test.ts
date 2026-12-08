import { beforeEach, describe, expect, it } from "vitest";
import { EXCAVATOR_TEMPLATE_ID, defaultTemplateFor, findChecklistTemplate } from "@/data/checklists";
import { saveEquipment, saveInspection, type InspectionDraft } from "@/lib/equipment/equipment-actions";
import { openLinkedObservations } from "@/lib/equipment/inspection-logic";
import { closeObservation } from "@/lib/observation-actions";
import { filterObservations } from "@/lib/observation-utils";
import { equipmentCollection, inspectionsCollection, observationsCollection } from "@/lib/stores";
import { EMPTY_FILTERS, type AnomalyObservation } from "@/types/observation";
import { resetStorage } from "./helpers";

const template = findChecklistTemplate(EXCAVATOR_TEMPLATE_ID)!;

function newExcavator() {
  return saveEquipment({
    name: "Pelle test",
    kind: "materiel",
    type: "Pelle hydraulique sur pneus",
    reference: "PE999",
    manufacturer: "XCMG",
    chassisNumber: "00099",
    company: "Sous-traitant test",
    site: "Chantier Nord – Démo",
    inspectionFrequency: 10,
    firstInspectionDate: "2026-10-01",
    checklistTemplateId: EXCAVATOR_TEMPLATE_ID,
  });
}

/** Brouillon : PH-01 et PH-05 non conformes, le reste conforme. */
function draft(key: string): InspectionDraft {
  return {
    submissionKey: key,
    inspectionDate: "2026-10-02",
    responsible: "Hicham Tazi — Chef de chantier",
    correctionDeadline: "2026-10-09",
    checkpoints: template.checkpoints.map((c) => ({
      checkpointId: c.id,
      result: c.id === "PH-01" || c.id === "PH-05" ? "non_conforme" : "conforme",
      description: c.id === "PH-01" ? "Marchepied gauche fissuré" : c.id === "PH-05" ? "Fuite au vérin de godet" : "",
      domain: c.id === "PH-05" ? "Environnement" : "Sécurité (SOR)",
      priority: c.id === "PH-01" ? "Élevée" : "Modérée",
      photo: c.id === "PH-01" || c.id === "PH-05" ? { kind: "existing", ref: `demo:photo-${c.id}` } : { kind: "none" },
    })),
  };
}

describe("checklist pelle hydraulique", () => {
  it("contient les 18 points dans l'ordre, avec les points conditionnels 09, 10, 17, 18", () => {
    expect(template.checkpoints).toHaveLength(18);
    expect(template.checkpoints[0].label).toBe("Accès, marchepieds et poignées en bon état");
    expect(template.checkpoints[4].label).toBe("Absence de fuite apparente");
    expect(template.checkpoints[17].label).toBe("Stabilisateurs et équipements de levage selon utilisation");
    expect(template.checkpoints.flatMap((c, i) => (c.conditional ? [i + 1] : []))).toEqual([9, 10, 17, 18]);
  });
  it("n'est pas proposée pour un matériel ou une zone non compatible", () => {
    expect(defaultTemplateFor("materiel", "Pelle hydraulique sur pneus")?.id).toBe(EXCAVATOR_TEMPLATE_ID);
    expect(defaultTemplateFor("materiel", "Camion benne")?.id).not.toBe(EXCAVATOR_TEMPLATE_ID);
    expect(defaultTemplateFor("zone", "Zone de stockage")?.id).not.toBe(EXCAVATOR_TEMPLATE_ID);
  });
});

describe("enregistrement d'une inspection", () => {
  beforeEach(() => resetStorage());

  it("crée exactement une observation par non-conformité, avec les bonnes informations", async () => {
    const before = observationsCollection.items().length;
    const equipment = newExcavator();
    const { inspection, observationIds, created } = await saveInspection(equipment, draft("k1"));

    expect(created).toBe(true);
    expect(observationIds).toHaveLength(2);
    const all = observationsCollection.items();
    expect(all).toHaveLength(before + 2);

    const access = all.find((o) => o.source?.checkpointId === "PH-01") as AnomalyObservation;
    expect(access).toMatchObject({
      type: "anomalie",
      status: "À traiter",
      domain: "Sécurité (SOR)",
      category: "Véhicules / Équipement mobile",
      situation: "Non-conformité",
      description: "Accès, marchepieds et poignées en bon état — Marchepied gauche fissuré",
      site: "Chantier Nord – Démo",
      zone: "PE999 — Pelle test",
      concernedCompany: "Sous-traitant test",
      date: "2026-10-02",
      priority: "Élevée",
      responsible: "Hicham Tazi — Chef de chantier",
      dueDate: "2026-10-09",
      photoId: "demo:photo-PH-01",
      source: { kind: "inspection", equipmentId: equipment.id, inspectionId: inspection.id, checkpointId: "PH-01", equipmentReference: "PE999" },
    });
    const leak = all.find((o) => o.source?.checkpointId === "PH-05")!;
    expect(leak.domain).toBe("Environnement");

    // Liens réciproques inspection ↔ observations, et aucune observation pour les points conformes.
    const ncResults = inspection.results.filter((r) => r.result === "non_conforme");
    expect(ncResults.map((r) => r.observationId).sort()).toEqual([...observationIds].sort());
    expect(inspection.results.filter((r) => r.observationId)).toHaveLength(2);

    // Visibles dans le module Observations (filtres par défaut).
    expect(filterObservations(all, EMPTY_FILTERS).filter((o) => observationIds.includes(o.id))).toHaveLength(2);

    // Planning mis à jour.
    expect(equipmentCollection.items().find((e) => e.id === equipment.id)).toMatchObject({
      lastInspectionDate: "2026-10-02",
      nextInspectionDate: "2026-10-12",
    });
  });

  it("est idempotent : une nouvelle tentative avec la même clé ne crée aucun doublon", async () => {
    const equipment = newExcavator();
    const first = await saveInspection(equipment, draft("same-key"));
    const countObs = observationsCollection.items().length;
    const countIns = inspectionsCollection.items().length;

    const retry = await saveInspection(equipment, draft("same-key"));
    expect(retry.created).toBe(false);
    expect(retry.inspection.id).toBe(first.inspection.id);
    expect(observationsCollection.items()).toHaveLength(countObs);
    expect(inspectionsCollection.items()).toHaveLength(countIns);

    // Après « rechargement » (caches vidés), toujours aucun doublon.
    resetStorageKeepingData();
    await saveInspection(equipment, draft("same-key"));
    expect(observationsCollection.items()).toHaveLength(countObs);
  });

  it("clôturer une observation liée met à jour le compteur sans modifier l'historique", async () => {
    const equipment = newExcavator();
    const { inspection } = await saveInspection(equipment, draft("k2"));
    const snapshot = JSON.stringify(inspectionsCollection.items().find((i) => i.id === inspection.id));
    expect(openLinkedObservations(observationsCollection.items(), equipment.id)).toHaveLength(2);

    const target = observationsCollection.items().find((o) => o.source?.checkpointId === "PH-01") as AnomalyObservation;
    closeObservation(target, "2026-10-05");

    expect(openLinkedObservations(observationsCollection.items(), equipment.id)).toHaveLength(1);
    expect(JSON.stringify(inspectionsCollection.items().find((i) => i.id === inspection.id))).toBe(snapshot);
    expect(inspection.results.find((r) => r.checkpointId === "PH-01")?.result).toBe("non_conforme");
  });

  it("une inspection sans non-conformité ne crée aucune observation", async () => {
    const equipment = newExcavator();
    const before = observationsCollection.items().length;
    const d = draft("k3");
    d.checkpoints = d.checkpoints.map((c) => ({ ...c, result: c.checkpointId === "PH-17" ? "non_applicable" : "conforme" }));
    const { observationIds } = await saveInspection(equipment, d);
    expect(observationIds).toEqual([]);
    expect(observationsCollection.items()).toHaveLength(before);
  });

  it("refuse un brouillon incomplet sans rien enregistrer", async () => {
    const equipment = newExcavator();
    const before = { obs: observationsCollection.items().length, ins: inspectionsCollection.items().length };
    const d = draft("k4");
    d.checkpoints[3] = { ...d.checkpoints[3], result: "" };
    await expect(saveInspection(equipment, d)).rejects.toThrow();
    expect(observationsCollection.items()).toHaveLength(before.obs);
    expect(inspectionsCollection.items()).toHaveLength(before.ins);
  });
});

/** Simule un rechargement de page : caches vidés, stockage conservé. */
function resetStorageKeepingData() {
  equipmentCollection.invalidate();
  inspectionsCollection.invalidate();
  observationsCollection.invalidate();
}
