import { beforeEach, describe, expect, it } from "vitest";
import { EXCAVATOR_TEMPLATE_ID, findChecklistTemplate } from "@/data/checklists";
import { SEED_EXCAVATOR_ID } from "@/data/equipment-seed";
import { completionKpi, conformityKpi } from "@/lib/dashboard/inspections";
import { saveEquipment, saveInspection, setArchived, type InspectionDraft } from "@/lib/equipment/equipment-actions";
import { deleteMonthlyReport, findMonthlyReport, saveMonthlyReport, validateMonthlyReport } from "@/lib/monthly-reports";
import { closeObservation } from "@/lib/observation-actions";
import { resetDemoData } from "@/lib/observations-store";
import { CURRENT_SCHEMA_VERSION, resetBootstrap } from "@/lib/storage/bootstrap";
import { invalidateAll } from "@/lib/storage/collection";
import { STORAGE_KEYS } from "@/lib/storage/keys";
import { kvGet } from "@/lib/storage/kv";
import { equipmentCollection, inspectionsCollection, monthlyReportsCollection, observationsCollection, occurrencesCollection } from "@/lib/stores";
import type { AnomalyObservation } from "@/types/observation";
import { resetStorage } from "./helpers";

function reload() {
  resetBootstrap();
  invalidateAll();
}

const DATA_KEYS = [
  STORAGE_KEYS.observations,
  STORAGE_KEYS.equipment,
  STORAGE_KEYS.equipmentDocuments,
  STORAGE_KEYS.inspections,
  STORAGE_KEYS.personnel,
  STORAGE_KEYS.personnelTrainings,
];

/** Navigateur v1.2.0 : toutes les données des modules, sans échéances ni bilans mensuels. */
function v120Storage() {
  resetStorage();
  observationsCollection.items();
  const data: Record<string, unknown> = Object.fromEntries(DATA_KEYS.map((k) => [k, kvGet(k)!]));
  // Les inspections v1.2.0 ne portent pas d'identifiant d'échéance.
  const inspections = JSON.parse(data[STORAGE_KEYS.inspections] as string).map((i: Record<string, unknown>) => {
    const copy = { ...i };
    delete copy.scheduledOccurrenceId;
    return copy;
  });
  data[STORAGE_KEYS.inspections] = JSON.stringify(inspections);
  return { ...data, [STORAGE_KEYS.meta]: { schemaVersion: 3, equipmentSeeded: true, personnelSeeded: true } };
}

describe("première installation v1.3.0", () => {
  beforeEach(() => resetStorage());

  it("enregistre les échéances et relie l'inspection de démonstration", () => {
    const occurrences = occurrencesCollection.items();
    const inspection = inspectionsCollection.items()[0];
    expect(inspection.scheduledOccurrenceId).toBeTruthy();
    const done = occurrences.find((o) => o.id === inspection.scheduledOccurrenceId)!;
    expect(done).toMatchObject({ status: "realisee", inspectionId: inspection.id, equipmentId: SEED_EXCAVATOR_ID });
    expect(occurrences.filter((o) => o.equipmentId === SEED_EXCAVATOR_ID && o.status === "prevue")).toHaveLength(1);
  });

  it("ajoute des bilans mensuels fictifs avec des cas incomplets", () => {
    const reports = monthlyReportsCollection.items();
    expect(reports.length).toBe(17); // 3 chantiers × 6 mois, un bilan volontairement absent
    expect(reports.some((r) => r.lostDays === null)).toBe(true);
    expect(new Set(reports.map((r) => `${r.siteId}-${r.year}-${r.month}`)).size).toBe(reports.length);
    expect(JSON.parse(kvGet(STORAGE_KEYS.meta)!)).toMatchObject({ schemaVersion: CURRENT_SCHEMA_VERSION, scheduleInitialized: true, monthlyReportsSeeded: true });
  });
});

describe("mise à niveau v1.2.0 → v1.3.0", () => {
  let before: Record<string, unknown>;
  beforeEach(() => {
    before = v120Storage();
    resetStorage(before);
  });

  it("conserve toutes les données existantes à l'identique", () => {
    occurrencesCollection.items();
    for (const key of DATA_KEYS) expect(kvGet(key), key).toBe(before[key]);
    expect(CURRENT_SCHEMA_VERSION).toBeGreaterThanOrEqual(4);
  });

  it("n'enregistre que l'échéance courante des matériels actifs (aucun historique inventé)", () => {
    const occurrences = occurrencesCollection.items();
    const active = equipmentCollection.items().filter((e) => !e.archived);
    expect(occurrences).toHaveLength(active.length);
    expect(occurrences.every((o) => o.origin === "migration" && o.status === "prevue" && o.inspectionId === null)).toBe(true);
    for (const e of active) expect(occurrences.find((o) => o.equipmentId === e.id)?.dueDate).toBe(e.nextInspectionDate);
    // L'inspection historique n'est pas reliée a posteriori : aucune échéance réalisée inventée.
    expect(inspectionsCollection.items()[0].scheduledOccurrenceId).toBeUndefined();
    expect(completionKpi(occurrences, { site: "", from: "2000-01-01", to: "2026-01-01" }, "2026-12-09").rate).toBeNull();
  });

  it("ne réécrit jamais des données saisies et ne s'exécute qu'une fois", () => {
    resetStorage({ ...before, [STORAGE_KEYS.monthlyReports]: [], [STORAGE_KEYS.inspectionSchedule]: [] });
    expect(monthlyReportsCollection.items()).toEqual([]);
    expect(occurrencesCollection.items()).toEqual([]);
    reload();
    expect(monthlyReportsCollection.items()).toEqual([]);
  });
});

const template = findChecklistTemplate(EXCAVATOR_TEMPLATE_ID)!;

function draft(key: string, date: string): InspectionDraft {
  return {
    submissionKey: key,
    inspectionDate: date,
    responsible: "Responsable test",
    correctionDeadline: "2026-12-20",
    checkpoints: template.checkpoints.map((c) => ({
      checkpointId: c.id,
      result: c.id === "PH-01" ? "non_conforme" : c.conditional ? "non_applicable" : "conforme",
      description: c.id === "PH-01" ? "Marchepied fissuré" : "",
      domain: "Sécurité (SOR)",
      priority: "Modérée",
      photo: { kind: "none" },
    })),
  };
}

describe("liaison inspection ↔ échéance", () => {
  beforeEach(() => resetStorage());

  it("une inspection réalise l'échéance ouverte et la suivante est enregistrée", async () => {
    const eq = saveEquipment({
      name: "Pelle échéances", kind: "materiel", type: "Pelle hydraulique sur pneus", reference: "PE777", manufacturer: "X", chassisNumber: "1",
      company: "GMC", site: "Chantier Sud – Démo", inspectionFrequency: 10, firstInspectionDate: "2026-12-01", checklistTemplateId: EXCAVATOR_TEMPLATE_ID,
    });
    const open = occurrencesCollection.items().filter((o) => o.equipmentId === eq.id);
    expect(open).toHaveLength(1);
    expect(open[0]).toMatchObject({ dueDate: "2026-12-01", status: "prevue" });

    const { inspection } = await saveInspection(equipmentCollection.items().find((e) => e.id === eq.id)!, draft("k-occ", "2026-12-02"));
    expect(inspection.scheduledOccurrenceId).toBe(open[0].id);
    const after = occurrencesCollection.items().filter((o) => o.equipmentId === eq.id);
    expect(after.find((o) => o.id === open[0].id)).toMatchObject({ status: "realisee", inspectionId: inspection.id });
    expect(after.filter((o) => o.status === "prevue").map((o) => o.dueDate)).toEqual(["2026-12-12"]);

    const kpi = completionKpi(occurrencesCollection.items(), { site: "site-003", from: "2026-12-01", to: "2026-12-31" }, "2026-12-09");
    expect(kpi).toEqual({ completed: 1, due: 1, rate: 100 });

    // Clôturer l'anomalie ne modifie pas le résultat historique de l'inspection.
    const conformityBefore = conformityKpi(inspectionsCollection.items().filter((i) => i.id === inspection.id));
    const anomaly = observationsCollection.items().find((o) => o.source?.inspectionId === inspection.id) as AnomalyObservation;
    closeObservation(anomaly, "2026-12-05");
    expect(observationsCollection.items().find((o) => o.id === anomaly.id)).toMatchObject({ status: "Clôturée" });
    expect(conformityKpi(inspectionsCollection.items().filter((i) => i.id === inspection.id))).toEqual(conformityBefore);
    expect(conformityBefore.notApplicable).toBeGreaterThan(0);

    // Archiver annule l'échéance ouverte.
    setArchived(equipmentCollection.items().find((e) => e.id === eq.id)!, true);
    expect(occurrencesCollection.items().filter((o) => o.equipmentId === eq.id && o.status === "prevue")).toHaveLength(0);
  });
});

describe("restauration des données de démonstration", () => {
  it("régénère les échéances sans toucher aux bilans mensuels", () => {
    resetStorage();
    saveMonthlyReport({ siteId: "Chantier Sud – Démo", year: 2020, month: 1, averageWorkforce: 1, workedHours: 1, incidents: 0, accidentsWithoutLostTime: 0, nonFatalLostTimeAccidents: 0, fatalAccidents: 0, lostDays: 0 });
    const reports = kvGet(STORAGE_KEYS.monthlyReports);
    resetDemoData();
    expect(occurrencesCollection.items().length).toBeGreaterThan(0);
    expect(inspectionsCollection.items()[0].scheduledOccurrenceId).toBeTruthy();
    expect(kvGet(STORAGE_KEYS.monthlyReports)).toBe(reports);
  });
});

describe("bilans mensuels", () => {
  beforeEach(() => resetStorage({ [STORAGE_KEYS.monthlyReports]: [] }));

  it("un seul bilan par chantier et par mois, zéros et valeurs manquantes conservés", () => {
    const input = { siteId: "Chantier Sud – Démo" as const, year: 2026, month: 11, averageWorkforce: 10, workedHours: 0, incidents: 0, accidentsWithoutLostTime: null, nonFatalLostTimeAccidents: 0, fatalAccidents: 0, lostDays: null };
    const first = saveMonthlyReport(input);
    const second = saveMonthlyReport({ ...input, incidents: 2 });
    expect(second.id).toBe(first.id);
    expect(monthlyReportsCollection.items()).toHaveLength(1);
    reload();
    const stored = findMonthlyReport(monthlyReportsCollection.items(), "Chantier Sud – Démo", 2026, 11)!;
    expect(stored).toMatchObject({ incidents: 2, workedHours: 0, lostDays: null, accidentsWithoutLostTime: null });
    deleteMonthlyReport(stored.id);
    expect(monthlyReportsCollection.items()).toHaveLength(0);
  });

  it("refuse les valeurs invalides", () => {
    const bad = { siteId: "Chantier Sud – Démo" as const, year: 2026, month: 13, averageWorkforce: -1, workedHours: 10, incidents: 1.5, accidentsWithoutLostTime: 0, nonFatalLostTimeAccidents: 0, fatalAccidents: 0, lostDays: 0 };
    expect(validateMonthlyReport(bad).length).toBe(3);
  });
});
