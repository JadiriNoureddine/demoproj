import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_SECTIONS } from "@/data/report-config";
import { SITE_IDS } from "@/data/sites";
import { filterDashboardInspections, filterDashboardObservations } from "@/lib/dashboard/filters";
import { completionKpi, conformityKpi } from "@/lib/dashboard/inspections";
import { aggregateMonth } from "@/lib/dashboard/monthly";
import { closeObservation } from "@/lib/observation-actions";
import { moveToTrash } from "@/lib/personnel/personnel-actions";
import {
  defaultConfiguration,
  defaultReportPeriod,
  isSectionCompatible,
  toggleSection,
  validateConfiguration,
  withReportType,
} from "@/lib/reports/report-config";
import { makeReportReference, monthsInPeriod, periodMonthly, reportScope } from "@/lib/reports/report-filters";
import { closureRate, type ReportSources } from "@/lib/reports/report-generator";
import { personnelCollection, observationsCollection, sitesCollection } from "@/lib/stores";
import { deleteOrArchiveSite } from "@/lib/sites/site-actions";
import { isSelectable } from "@/lib/sites/site-logic";
import type { MonthlyReport } from "@/types/monthly-report";
import type { AnomalyObservation } from "@/types/observation";
import { REPORT_TYPES } from "@/types/report";
import { resetStorage } from "./helpers";
import { TODAY, generate, liveSources, metricOf, tableOf } from "./report-helpers";

const SIX_MONTHS = { startDate: "2026-06-01", endDate: TODAY };

beforeEach(() => resetStorage());

describe("configuration d'un rapport", () => {
  it("propose le mois en cours jusqu'à aujourd'hui et « Service HSE » par défaut", () => {
    expect(defaultReportPeriod("2026-12-09")).toEqual({ startDate: "2026-12-01", endDate: "2026-12-09" });
    const c = defaultConfiguration("2026-12-09");
    expect(c.preparedBy).toBe("Service HSE");
    expect(c.siteId).toBeNull();
    expect(c.selectedSections).toEqual(DEFAULT_SECTIONS.global);
    expect(c.selectedSections).not.toContain("photos");
  });

  it("ne garde que les sections compatibles avec le type", () => {
    for (const type of REPORT_TYPES) {
      const c = defaultConfiguration(TODAY, type);
      expect(c.selectedSections.every((s) => isSectionCompatible(type, s))).toBe(true);
    }
    expect(isSectionCompatible("inspections", "personnel")).toBe(false);
    const c = defaultConfiguration(TODAY, "inspections");
    expect(toggleSection(c, "personnel", true)).toBe(c);
  });

  it("réinitialise les sections au changement de type et conserve le reste", () => {
    const c = { ...defaultConfiguration(TODAY), title: "Mon titre", preparedBy: "A. B." };
    const next = withReportType(c, "personnel");
    expect(next.selectedSections).toEqual(DEFAULT_SECTIONS.personnel);
    expect(next.title).toBe("Mon titre");
    expect(next.preparedBy).toBe("A. B.");
  });

  it("coche les photos et synchronise includePhotos", () => {
    const c = toggleSection(defaultConfiguration(TODAY, "observations"), "photos", true);
    expect(c.includePhotos).toBe(true);
    expect(c.selectedSections.at(-1)).toBe("photos");
  });

  it("refuse une période inversée et une sélection sans contenu", () => {
    const c = defaultConfiguration(TODAY);
    expect(validateConfiguration({ ...c, startDate: "2026-12-10", endDate: "2026-12-01" }).period).toBeTruthy();
    expect(validateConfiguration({ ...c, selectedSections: ["cover", "photos"] }).sections).toBeTruthy();
    expect(validateConfiguration({ ...c, preparedBy: "  " }).preparedBy).toBeTruthy();
    expect(validateConfiguration(c)).toEqual({});
  });

  it("génère des références uniques", () => {
    const now = new Date(2026, 11, 9, 14, 5, 7);
    expect(makeReportReference(now, new Set())).toBe("RAP-20261209-140507");
    expect(makeReportReference(now, new Set(["RAP-20261209-140507"]))).toBe("RAP-20261209-140507-2");
  });
});

describe("filtres et périmètre", () => {
  it("applique les mêmes filtres que le tableau de bord (bornes incluses, chantier)", () => {
    const src = liveSources();
    const config = { ...SIX_MONTHS, siteId: SITE_IDS.boujmil };
    const doc = generate(config);
    const expected = filterDashboardObservations(src.observations, reportScope(config));
    expect(expected.length).toBeGreaterThan(0);
    expect(tableOf(doc, "observations").rows.map((r) => r[0]).sort()).toEqual(expected.map((o) => o.id).sort());
    const siteName = sitesCollection.items().find((s) => s.id === SITE_IDS.boujmil)!.name;
    expect(tableOf(doc, "observations").rows.every((r) => r[2] === siteName)).toBe(true);
  });

  it("inclut les observations datées du premier et du dernier jour", () => {
    const src = liveSources();
    const day = src.observations[0].date;
    const doc = generate({ reportType: "observations", startDate: day, endDate: day });
    const ids = tableOf(doc, "observations").rows.map((r) => r[0]);
    expect(ids).toEqual(expect.arrayContaining(src.observations.filter((o) => o.date === day).map((o) => o.id)));
    expect(ids.length).toBe(src.observations.filter((o) => o.date === day).length);
  });

  it("accepte un chantier archivé (rapport historique)", () => {
    const anomaly = observationsCollection.items().find((o) => o.site === SITE_IDS.sud);
    expect(anomaly).toBeTruthy();
    expect(deleteOrArchiveSite(SITE_IDS.sud)).toBe("archived");
    expect(isSelectable(sitesCollection.items().find((s) => s.id === SITE_IDS.sud)!)).toBe(false);
    const doc = generate({ ...SIX_MONTHS, siteId: SITE_IDS.sud });
    expect(doc.siteDisplayName).toBe(sitesCollection.items().find((s) => s.id === SITE_IDS.sud)!.name);
    expect(tableOf(doc, "observations").rows.length).toBeGreaterThan(0);
  });

  it("découpe la période en mois complets et partiels", () => {
    const m = monthsInPeriod("2026-06-15", "2026-09-30");
    expect(m.complete).toEqual([
      { year: 2026, month: 7 },
      { year: 2026, month: 8 },
      { year: 2026, month: 9 },
    ]);
    expect(m.partial).toEqual([{ year: 2026, month: 6 }]);
    expect(monthsInPeriod("2026-12-10", "2026-12-01")).toEqual({ complete: [], partial: [] });
  });
});

describe("indicateurs : mêmes calculs que le tableau de bord", () => {
  it("taux de conformité et réalisation des échéances identiques", () => {
    const src = liveSources();
    const doc = generate(SIX_MONTHS);
    const scope = reportScope({ siteId: null, ...SIX_MONTHS });
    expect(metricOf(doc, "g-conf").value).toBe(conformityKpi(filterDashboardInspections(src.inspections, scope)).rate);
    expect(metricOf(doc, "g-completion").value).toBe(completionKpi(src.occurrences, scope, TODAY).rate);
  });

  it("taux de clôture = clôturées / anomalies × 100, bonnes pratiques exclues", () => {
    expect(closureRate([{ status: "Clôturée" }, { status: "À traiter" }, { status: "À traiter" }, { status: "Clôturée" }])).toBe(50);
    expect(closureRate([])).toBeNull();
    const doc = generate({ ...SIX_MONTHS, reportType: "observations" });
    const rows = tableOf(doc, "observations").rows;
    const anomalies = rows.filter((r) => r[5] === "À corriger");
    const closed = anomalies.filter((r) => String(r[9]).startsWith("Clôturée")).length;
    expect(metricOf(doc, "obs-closure").value).toBeCloseTo((closed / anomalies.length) * 100);
    expect(metricOf(doc, "obs-good").value).toBe(rows.length - anomalies.length);
  });

  it("N/D quand le dénominateur est nul (jamais 0 %)", () => {
    const doc = generate({ startDate: "2020-01-01", endDate: "2020-01-31" });
    expect(metricOf(doc, "g-closure").value).toBeNull();
    expect(metricOf(doc, "g-closure").missingLabel).toBe("N/D");
    expect(metricOf(doc, "g-conf").value).toBeNull();
    expect(tableOf(doc, "observations").rows).toHaveLength(0);
  });

  it("TF / TG d'un mois complet identiques à l'agrégat du tableau de bord", () => {
    const src = liveSources();
    const reports: MonthlyReport[] = src.monthlyReports;
    const { year, month } = reports[0];
    const mm = String(month).padStart(2, "0");
    const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const active = src.sites.filter(isSelectable).map((s) => s.id);
    const agg = aggregateMonth(reports, active, year, month, { includeReportingSites: true });
    const doc = generate({ startDate: `${year}-${mm}-01`, endDate: `${year}-${mm}-${last}` });
    expect(metricOf(doc, "m-tf").value).toBe(agg.isComplete ? agg.frequencyRate : null);
    expect(metricOf(doc, "m-tg").value).toBe(agg.isComplete ? agg.severityRate : null);
    expect(tableOf(doc, "monthly").rows).toHaveLength(1);
  });

  it("une donnée mensuelle manquante n'est jamais affichée comme zéro", () => {
    const sid = SITE_IDS.boujmil;
    const rep = (month: number, v: Partial<MonthlyReport> = {}): MonthlyReport => ({
      id: `r-${month}`, siteId: sid, year: 2026, month,
      averageWorkforce: 10, workedHours: 1000, incidents: 0, accidentsWithoutLostTime: 0,
      nonFatalLostTimeAccidents: 0, fatalAccidents: 0, lostDays: 0, createdAt: "", updatedAt: "", ...v,
    });
    const m = periodMonthly([rep(7, { workedHours: null }), rep(8, { averageWorkforce: 20 })], sid, [sid], "2026-07-01", "2026-08-31");
    expect(m.totals.workedHours).toBeNull();
    expect(m.totals.averageWorkforce).toBe(15); // moyenne des effectifs mensuels
    expect(m.totals.incidents).toBe(0); // zéro saisi = vrai zéro
    expect(m.frequencyRate).toBeNull();
    expect(m.isComplete).toBe(false);
    expect(m.incompleteMonths).toEqual([{ year: 2026, month: 7 }]);
    const sum = periodMonthly([rep(7), rep(8, { nonFatalLostTimeAccidents: 1, lostDays: 4 })], sid, [sid], "2026-07-01", "2026-08-31");
    expect(sum.totals.workedHours).toBe(2000);
    expect(sum.frequencyRate).toBeCloseTo(500); // 1 × 1e6 / 2000 (sommes, pas moyenne de taux)
    expect(sum.severityRate).toBeCloseTo(2);
  });

  it("exclut et signale les mois partiels", () => {
    const doc = generate(SIX_MONTHS);
    const kpi = doc.sections.find((s) => s.id === "kpi")!;
    expect(kpi.notices.join(" ")).toMatch(/Mois partiels exclus/);
    expect(tableOf(doc, "monthly").rows.map((r) => r[0])).not.toContain("Décembre 2026");
    const partialOnly = generate({ startDate: "2026-12-01", endDate: TODAY });
    expect(metricOf(partialOnly, "m-tf").value).toBeNull();
    expect(partialOnly.sections.find((s) => s.id === "kpi")!.notices.join(" ")).toMatch(/aucun mois calendaire complet/);
  });
});

describe("contenu du document", () => {
  it("chaque type ne contient que ses sections", () => {
    const ins = generate({ ...SIX_MONTHS, reportType: "inspections" });
    expect(ins.sections.map((s) => s.id)).not.toContain("personnel");
    expect(ins.tables.map((t) => t.id)).not.toContain("trainings");
    const staff = generate({ reportType: "personnel" });
    expect(staff.sections.find((s) => s.id === "personnel")?.asOfGeneration).toBe(true);
    expect(staff.tables.map((t) => t.id)).toEqual(expect.arrayContaining(["personnel", "trainings"]));
  });

  it("n'exporte ni CIN ni pièce jointe", () => {
    const doc = generate({ ...SIX_MONTHS });
    const json = JSON.stringify(doc);
    for (const p of personnelCollection.items()) if (p.cin) expect(json).not.toContain(p.cin);
    for (const t of doc.tables) expect(t.columns.map((c) => c.label.toLowerCase())).not.toContain("cin");
  });

  it("exclut les personnes supprimées", () => {
    const before = metricOf(generate({ reportType: "personnel" }), "staff-count").value!;
    const victim = personnelCollection.items().find((p) => !p.deletedAt)!;
    moveToTrash(victim);
    const doc = generate({ reportType: "personnel" });
    expect(metricOf(doc, "staff-count").value).toBe(before - 1);
    expect(JSON.stringify(tableOf(doc, "personnel").rows)).not.toContain(victim.lastName);
  });

  it("les graphiques se rapprochent de leur tableau", () => {
    const doc = generate({ ...SIX_MONTHS });
    const charts = new Map(doc.sections.flatMap((s) => s.charts).map((c) => [c.id, c]));
    const total = (id: string) => charts.get(id)!.data.reduce((a, d) => a + d.value, 0);
    const sumCol = (tableId: string, i: number) => tableOf(doc, tableId).rows.reduce<number>((a, r) => a + (typeof r[i] === "number" ? r[i] : 0), 0);
    const obsRows = tableOf(doc, "observations").rows;
    for (const id of ["obs-domain", "obs-status", "obs-category"]) expect(total(id), id).toBe(obsRows.length);
    expect(total("obs-priority")).toBe(obsRows.filter((r) => r[5] === "À corriger").length);
    expect(total("an-status")).toBe(tableOf(doc, "anomalies").rows.length);
    expect(total("an-priority")).toBe(tableOf(doc, "anomalies").rows.length);
    expect(total("ins-conformity")).toBe(sumCol("inspections", 4) + sumCol("inspections", 5) + sumCol("inspections", 6));
    expect(total("eq-docs")).toBe(tableOf(doc, "documents").rows.length);
    expect(total("staff-site")).toBe(tableOf(doc, "personnel").rows.length);
    expect(total("staff-company")).toBe(tableOf(doc, "personnel").rows.length);
    if (charts.has("monthly-hours")) expect(total("monthly-hours")).toBe(sumCol("monthly", 3));
    expect(charts.get("staff-status")!.data.find((d) => d.label === "Non concerné")!.value).toBe(sumCol("personnel", 7));
  });

  it("est déterministe et sans données inventées", () => {
    const a = generate(SIX_MONTHS);
    const b = generate(SIX_MONTHS);
    const strip = (d: typeof a) => ({ ...d, id: "", reference: "" });
    expect(strip(a)).toEqual(strip(b));
    expect(a.executiveSummary.length).toBeGreaterThan(0);
    expect(a.calculationVersion).toBeTruthy();
  });

  it("signale un périmètre sans donnée", () => {
    const doc = generate({ reportType: "observations", startDate: "2020-01-01", endDate: "2020-01-31" });
    expect(doc.isEmpty).toBe(true);
    expect(doc.executiveSummary.join(" ")).toMatch(/Aucune donnée/);
    expect(tableOf(doc, "observations").rows).toHaveLength(0);
  });

  it("reflète l'état courant des sources à chaque génération", () => {
    const anomaly = observationsCollection.items().find((o): o is AnomalyObservation => o.type === "anomalie" && o.status !== "Clôturée" && o.date >= SIX_MONTHS.startDate)!;
    const before = metricOf(generate(SIX_MONTHS), "g-closure").value!;
    closeObservation(anomaly, TODAY);
    expect(metricOf(generate(SIX_MONTHS), "g-closure").value!).toBeGreaterThan(before);
  });

  it("limite les photos et les sources sont celles des observations", () => {
    const src: ReportSources = liveSources();
    const doc = generate({ ...SIX_MONTHS, reportType: "observations", selectedSections: [...DEFAULT_SECTIONS.observations, "photos"], includePhotos: true }, src);
    expect(doc.photos.length).toBeGreaterThan(0);
    for (const p of doc.photos) {
      const o = src.observations.find((x) => x.id === p.observationId)!;
      expect(p.before).toBe(o.photoId);
    }
  });
});
