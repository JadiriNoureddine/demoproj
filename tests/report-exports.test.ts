import ExcelJS from "exceljs";
import { beforeEach, describe, expect, it } from "vitest";
import { reportCsvFileName, reportTableToCsv } from "@/lib/reports/report-csv";
import { reportExcelFileName, reportWorkbookBuffer } from "@/lib/reports/report-excel";
import { neutralizeFormula, periodFileLabel, safeFileName } from "@/lib/reports/report-format";
import type { ReportDocument, ReportTable } from "@/types/report";
import { resetStorage } from "./helpers";
import { TODAY, generate, tableOf } from "./report-helpers";

beforeEach(() => resetStorage());

/** Document généré puis enrichi d'une ligne piégée (saisie utilisateur commençant par « = »). */
function withInjection(doc: ReportDocument): ReportDocument {
  const t = tableOf(doc, "observations");
  const row = [...t.rows[0]];
  row[4] = '=HYPERLINK("http://exemple.invalid","clic")';
  row[7] = "@Responsable ; « équipe » été";
  t.rows.unshift(row);
  return doc;
}

describe("export CSV", () => {
  it("utilise le point-virgule, conserve les accents et protège contre les formules", () => {
    const doc = withInjection(generate({ reportType: "observations", startDate: "2026-06-01", endDate: TODAY }));
    const csv = reportTableToCsv(tableOf(doc, "observations"));
    const [header, first] = csv.split("\r\n");
    expect(header).toBe('"Référence";"Date";"Chantier";"Domaine";"Description";"Type";"Priorité";"Responsable";"Échéance";"Statut"');
    expect(first).toContain(`"'=HYPERLINK(""http://exemple.invalid"",""clic"")"`);
    expect(first).toContain('"\'@Responsable ; « équipe » été"');
    expect(first).toMatch(/"\d{2}\/\d{2}\/\d{4}"/); // dates au format français
  });

  it("écrit les nombres avec une virgule décimale et les valeurs manquantes en toutes lettres", () => {
    const t: ReportTable = {
      id: "inspections", title: "t", sheetName: "s", fileLabel: "Inspections", emptyLabel: "",
      columns: [
        { key: "a", label: "Taux", kind: "percent", width: 10, missingLabel: "N/D" },
        { key: "b", label: "Heures", kind: "number", width: 10, missingLabel: "À renseigner" },
      ],
      rows: [[87.5, 1234.5], [null, null]],
    };
    expect(reportTableToCsv(t).split("\r\n")).toEqual(['"Taux (%)";"Heures"', '"87,5";"1234,5"', '"N/D";"À renseigner"']);
  });

  it("nomme le fichier d'après la table et la période", () => {
    const doc = generate({ reportType: "observations", startDate: "2026-12-01", endDate: "2026-12-09" });
    expect(reportCsvFileName(doc, tableOf(doc, "observations"))).toBe("GMC-HSE-Observations-2026-12.csv");
    expect(periodFileLabel("2026-10-01", "2026-12-09")).toBe("2026-10-01_2026-12-09");
    expect(safeFileName("Rapport du personnel et des formations")).toBe("Rapport-du-personnel-et-des-formations");
    expect(neutralizeFormula("+33 6")).toBe("'+33 6");
    expect(neutralizeFormula("Texte")).toBe("Texte");
  });
});

describe("export Excel (.xlsx réel)", () => {
  it("produit un classeur relisible avec feuilles, en-têtes figés, filtres et cellules typées", async () => {
    const doc = withInjection(generate({ startDate: "2026-06-01", endDate: TODAY }));
    const buffer = await reportWorkbookBuffer(doc);
    const bytes = new Uint8Array(buffer);
    expect([bytes[0], bytes[1]]).toEqual([0x50, 0x4b]); // archive ZIP (PK), pas un CSV renommé

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
    const names = wb.worksheets.map((w) => w.name);
    expect(names.slice(0, 2)).toEqual(["Synthèse", "Indicateurs HSE"]);
    expect(names).toEqual(expect.arrayContaining(doc.tables.map((t) => t.sheetName)));
    expect(names.every((n) => n.length <= 31)).toBe(true);

    const synth = wb.getWorksheet("Synthèse")!;
    const values: string[] = [];
    synth.eachRow((r) => values.push(String(r.getCell(1).value)));
    expect(values).toEqual(expect.arrayContaining(["Référence", "Préparé par", "Avertissement"]));

    const obs = wb.getWorksheet("Observations")!;
    expect(obs.views[0]).toMatchObject({ state: "frozen", ySplit: 1 });
    expect(obs.autoFilter).toBeTruthy();
    expect(obs.getRow(1).getCell(1).value).toBe("Référence");
    expect(obs.getRow(2).getCell(2).value).toBeInstanceOf(Date);
    expect(obs.getRow(2).getCell(5).value).toBe(`'=HYPERLINK("http://exemple.invalid","clic")`);
    expect(obs.getRow(2).getCell(8).value).toBe("'@Responsable ; « équipe » été");
    obs.eachRow((r) => r.eachCell((c) => expect(c.type).not.toBe(ExcelJS.ValueType.Formula)));

    const kpi = wb.getWorksheet("Indicateurs HSE")!;
    const rows: Array<[string, unknown, string]> = [];
    kpi.eachRow((r, i) => {
      if (i > 1) rows.push([String(r.getCell(2).value), r.getCell(3).value, String(r.getCell(4).value)]);
    });
    const conf = rows.find((r) => r[0] === "Taux de conformité")!;
    expect(typeof conf[1]).toBe("number");
    expect(conf[1] as number).toBeLessThanOrEqual(1); // pourcentage stocké en fraction, format 0.0 %
    const tf = rows.find((r) => r[0] === "Taux de fréquence (TF)")!;
    if (tf[1] === null || tf[1] === "N/D") expect(tf[2]).toBe("N/D");

    const ins = wb.getWorksheet("Inspections")!;
    expect(typeof ins.getRow(2).getCell(5).value).toBe("number");
  });

  it("écrit « À renseigner » plutôt que 0 pour une valeur mensuelle manquante", async () => {
    const doc = generate({ startDate: "2026-06-01", endDate: TODAY });
    const monthly = tableOf(doc, "monthly");
    const idx = monthly.rows.findIndex((r) => r.includes(null));
    expect(idx).toBeGreaterThanOrEqual(0); // les données de démonstration comportent des bilans incomplets
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await reportWorkbookBuffer(doc));
    const sheet = wb.getWorksheet(monthly.sheetName)!;
    const cells = (sheet.getRow(idx + 2).values as unknown[]).slice(1);
    expect(cells.some((v) => v === "À renseigner" || v === "N/D")).toBe(true);
    expect(reportExcelFileName(doc)).toBe(`GMC-HSE-Rapport-global-HSE-2026-06-01_${TODAY}.xlsx`);
  });
});
