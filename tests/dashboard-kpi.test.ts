import { describe, expect, it } from "vitest";
import { documentSummary } from "@/lib/dashboard/documents";
import { effectiveFilters, filterDashboardInspections, filterDashboardObservations, inDateRange, validateDateRange } from "@/lib/dashboard/filters";
import { formatMeasure, formatPercent, formatRate } from "@/lib/dashboard/format";
import { completionKpi, conformityKpi, inspectionMonthlySeries } from "@/lib/dashboard/inspections";
import { aggregateMonth, defaultPeriod, frequencyRate, periodOptions, severityRate } from "@/lib/dashboard/monthly";
import { anomalyBucket, domainSummary, inspectionAnomalies } from "@/lib/dashboard/observations";
import type { Equipment, EquipmentDocument, Inspection, InspectionOccurrence, InspectionResult } from "@/types/equipment";
import type { MonthlyReport } from "@/types/monthly-report";
import type { Observation, Site } from "@/types/observation";

const A: Site = "Parc Éolien de Boujmil";
const B: Site = "Chantier Nord – Démo";

function report(site: Site, month: number, values: Partial<MonthlyReport> = {}): MonthlyReport {
  return {
    id: `r-${site}-${month}`, siteId: site, year: 2026, month,
    averageWorkforce: 10, workedHours: 1000, incidents: 0, accidentsWithoutLostTime: 0,
    nonFatalLostTimeAccidents: 0, fatalAccidents: 0, lostDays: 0,
    createdAt: "", updatedAt: "", ...values,
  };
}

describe("taux de fréquence et de gravité", () => {
  it("applique les formules de démonstration", () => {
    expect(frequencyRate(2, 1, 1_500_000)).toBe(2);
    expect(severityRate(12, 4000)).toBe(3);
  });
  it("ne divise jamais par zéro et ne calcule rien sans donnée", () => {
    expect(frequencyRate(1, 0, 0)).toBeNull();
    expect(severityRate(3, 0)).toBeNull();
    expect(frequencyRate(null, 0, 1000)).toBeNull();
    expect(severityRate(null, 1000)).toBeNull();
  });
});

describe("agrégation des bilans mensuels", () => {
  it("additionne numérateurs et dénominateurs (pas de moyenne de taux)", () => {
    const reports = [
      report(A, 10, { workedHours: 1000, nonFatalLostTimeAccidents: 1, lostDays: 10 }),
      report(B, 10, { workedHours: 3000, nonFatalLostTimeAccidents: 0, lostDays: 2 }),
    ];
    const agg = aggregateMonth(reports, [A, B], 2026, 10);
    expect(agg.isComplete).toBe(true);
    expect(agg.values.workedHours).toBe(4000);
    expect(agg.frequencyRate).toBeCloseTo(250); // 1 × 1e6 / 4000 (≠ moyenne 500)
    expect(agg.severityRate).toBeCloseTo(3); // 12 × 1000 / 4000
  });

  it("affiche les zéros saisis comme de vraies valeurs", () => {
    const agg = aggregateMonth([report(A, 10)], [A], 2026, 10);
    expect(agg.values.incidents).toBe(0);
    expect(agg.frequencyRate).toBe(0);
    expect(formatMeasure(agg.values.incidents)).toBe("0");
  });

  it("une valeur manquante n'est jamais un zéro et bloque les taux", () => {
    const agg = aggregateMonth([report(A, 10, { lostDays: null })], [A], 2026, 10);
    expect(agg.values.lostDays).toBeNull();
    expect(agg.isComplete).toBe(false);
    expect(agg.frequencyRate).toBeNull();
    expect(agg.severityRate).toBeNull();
    expect(formatMeasure(agg.values.lostDays)).toBe("À renseigner");
    expect(formatRate(agg.severityRate)).toBe("N/D");
  });

  it("signale un total partiel quand un chantier n'a pas de bilan", () => {
    const agg = aggregateMonth([report(A, 10, { workedHours: 500 })], [A, B], 2026, 10);
    expect(agg.reportsFound).toBe(1);
    expect(agg.values.workedHours).toBe(500);
    expect(agg.partial.workedHours).toBe(true);
    expect(agg.complete.workedHours).toBeNull();
    expect(agg.frequencyRate).toBeNull();
  });

  it("des heures nulles ne produisent aucun taux", () => {
    const agg = aggregateMonth([report(A, 10, { workedHours: 0 })], [A], 2026, 10);
    expect(agg.isComplete).toBe(true);
    expect(agg.frequencyRate).toBeNull();
    expect(agg.severityRate).toBeNull();
  });

  it("aucun bilan : tout est « À renseigner »", () => {
    const agg = aggregateMonth([], [A], 2026, 10);
    expect(agg.values.averageWorkforce).toBeNull();
    expect(agg.reportsFound).toBe(0);
  });

  it("période par défaut et options", () => {
    expect(periodOptions("2026-12-09", 3)).toEqual(["2026-12", "2026-11", "2026-10"]);
    expect(defaultPeriod([report(A, 10), report(A, 11)], [A], "2026-12-09")).toBe("2026-11");
    expect(defaultPeriod([], [A], "2026-01-09")).toBe("2025-12");
  });
});

describe("filtres", () => {
  it("valide et applique une plage inclusive", () => {
    expect(validateDateRange("2026-10-05", "2026-10-01")).not.toBeNull();
    expect(validateDateRange("2026-10-01", "2026-10-01")).toBeNull();
    expect(inDateRange("2026-10-01", "2026-10-01", "2026-10-01")).toBe(true);
    expect(inDateRange("2026-10-02", "", "2026-10-01")).toBe(false);
    expect(effectiveFilters({ site: A, from: "2026-10-05", to: "2026-10-01" })).toEqual({ site: A, from: "", to: "" });
  });
});

function occ(id: string, dueDate: string, status: InspectionOccurrence["status"], site: Site = A): InspectionOccurrence {
  return { id, equipmentId: "e1", site, dueDate, status, inspectionId: status === "realisee" ? `i-${id}` : null, origin: "planning", createdAt: "2026-10-01T00:00:00Z", updatedAt: "" };
}

function result(r: InspectionResult["result"]): InspectionResult {
  return { id: "", checkpointId: "", checkpointNumber: 1, checkpointLabel: "", conditional: false, result: r, description: "", domain: null, priority: null, photoId: null, observationId: null };
}

function inspection(id: string, date: string, results: InspectionResult["result"][], site: Site = A): Inspection {
  return {
    id, submissionKey: id, equipmentId: "e1", inspectionDate: date, responsible: "", correctionDeadline: null, checklistTemplateId: "", checklistTemplateName: "", createdAt: "",
    equipment: { name: "", type: "", reference: "", manufacturer: "", chassisNumber: "", company: "", site },
    results: results.map(result),
  };
}

describe("indicateurs d'inspection", () => {
  it("échéances réalisées : chaque échéance une fois, futures et annulées exclues", () => {
    const list = [occ("o1", "2026-10-01", "realisee"), occ("o1", "2026-10-01", "realisee"), occ("o2", "2026-10-05", "prevue"), occ("o3", "2026-12-30", "prevue"), occ("o4", "2026-10-03", "annulee"), occ("o5", "2026-10-02", "realisee", B)];
    const k = completionKpi(list, { site: A, from: "", to: "" }, "2026-12-09");
    expect(k).toEqual({ completed: 1, due: 2, rate: 50 });
  });

  it("N/D sans échéance enregistrée (aucun historique inventé)", () => {
    expect(completionKpi([], { site: "", from: "", to: "" }, "2026-12-09").rate).toBeNull();
    expect(formatPercent(null)).toBe("N/D");
  });

  it("contrôles conformes : « Non applicable » exclu", () => {
    const k = conformityKpi([inspection("i1", "2026-10-02", ["conforme", "conforme", "non_conforme", "non_applicable"])]);
    expect(k.conforming).toBe(2);
    expect(k.nonConforming).toBe(1);
    expect(k.notApplicable).toBe(1);
    expect(k.rate).toBeCloseTo(66.67, 1);
    expect(conformityKpi([inspection("i2", "2026-10-02", ["non_applicable"])]).rate).toBeNull();
  });

  it("filtre les inspections par chantier enregistré et date", () => {
    const list = [inspection("i1", "2026-10-02", []), inspection("i2", "2026-11-02", []), inspection("i3", "2026-10-02", [], B)];
    expect(filterDashboardInspections(list, { site: A, from: "2026-10-01", to: "2026-10-31" }).map((i) => i.id)).toEqual(["i1"]);
  });

  it("série mensuelle : mois sans historique d'échéances laissés vides", () => {
    const series = inspectionMonthlySeries([occ("o1", "2026-10-01", "realisee")], [inspection("i1", "2026-08-02", ["conforme"])], [A], 2026, "2026-11-15");
    expect(series[7]).toMatchObject({ month: 8, scheduled: null, performed: 1, conformityRate: 100 });
    expect(series[9]).toMatchObject({ scheduled: 1, scheduledDone: 1 });
    expect(series[10]).toMatchObject({ scheduled: 0, performed: 0, conformityRate: null });
    expect(series[11]).toMatchObject({ scheduled: null, performed: null });
  });
});

describe("documents des équipements", () => {
  const eq = (id: string, archived = false, site: Site = A) => ({ id, site, archived }) as Equipment;
  const doc = (equipmentId: string, documentType: EquipmentDocument["documentType"], state: EquipmentDocument["state"], expirationDate: string | null = null) =>
    ({ id: `${equipmentId}-${documentType}`, equipmentId, documentType, state, expirationDate }) as EquipmentDocument;

  it("compte les 7 emplacements des matériels actifs du chantier, archivés exclus", () => {
    const s = documentSummary(
      [eq("e1"), eq("e2", true), eq("e3", false, B)],
      [doc("e1", "carte_grise", "sans_echeance"), doc("e1", "assurance", "avec_echeance", "2026-12-15"), doc("e1", "visite_technique", "manquant"), doc("e1", "vignette", "non_applicable"), doc("e2", "carte_grise", "manquant")],
      A,
      "2026-12-09",
    );
    expect(s.total).toBe(7);
    expect(s.counts).toEqual({ green: 1, orange: 1, red: 1, grey: 4 });
    expect(documentSummary([eq("e1"), eq("e3", false, B)], [], "", "2026-12-09").total).toBe(14);
  });
});

function obs(id: string, domain: Observation["domain"], type: Observation["type"], extra: Record<string, unknown> = {}): Observation {
  return { id, domain, type, site: A, date: "2026-10-02", description: id, status: "À traiter", responsible: "", dueDate: null, ...extra } as unknown as Observation;
}

describe("observations", () => {
  it("les domaines se réconcilient avec le total", () => {
    const list = [obs("1", "Sécurité (SOR)", "anomalie"), obs("2", "Sécurité (SOR)", "bonne_pratique"), obs("3", "Environnement", "anomalie"), obs("4", "Santé", "bonne_pratique")];
    const s = domainSummary(list);
    expect(s.total).toBe(4);
    expect(s.domains.reduce((a, d) => a + d.total, 0)).toBe(4);
    expect(s.domains.find((d) => d.domain === "Sécurité (SOR)")).toMatchObject({ anomalies: 1, goodPractices: 1 });
  });

  it("filtre par chantier et dates inclusives", () => {
    const list = [obs("1", "Santé", "anomalie"), obs("2", "Santé", "anomalie", { date: "2026-10-03" }), obs("3", "Santé", "anomalie", { site: B })];
    expect(filterDashboardObservations(list, { site: A, from: "2026-10-02", to: "2026-10-02" }).map((o) => o.id)).toEqual(["1"]);
  });

  it("anomalies d'inspection : regroupement et décompte à résoudre", () => {
    expect(anomalyBucket("À valider")).toBe("En cours");
    const src = (equipmentId: string) => ({ source: { kind: "inspection", equipmentId, equipmentName: "Ancien nom", equipmentReference: "OLD1", inspectionId: "i", checkpointId: "c" } });
    const list = [
      obs("a", "Sécurité (SOR)", "anomalie", src("e1")),
      obs("b", "Sécurité (SOR)", "anomalie", { ...src("e2"), status: "À valider" }),
      obs("c", "Sécurité (SOR)", "anomalie", { ...src("gone"), status: "Clôturée" }),
      obs("d", "Sécurité (SOR)", "anomalie"), // hors inspection
    ];
    const s = inspectionAnomalies(list, [{ id: "e1", name: "Pelle", reference: "PE1", archived: false } as Equipment, { id: "e2", name: "Nacelle", reference: "NA1", archived: true } as Equipment]);
    expect(s.counts).toEqual({ "À traiter": 1, "En cours": 1, Clôturée: 1 });
    expect(s.unresolved).toBe(2);
    expect(s.awaitingValidation).toBe(1);
    expect(s.rows.map((r) => [r.equipmentName, r.equipmentState])).toEqual([["Pelle", "active"], ["Nacelle", "archived"], ["Ancien nom", "missing"]]);
  });
});
