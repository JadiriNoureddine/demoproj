import { todayIso } from "@/lib/dates";
import { defaultConfiguration } from "@/lib/reports/report-config";
import { generateReport, type ReportSources } from "@/lib/reports/report-generator";
import {
  documentsCollection,
  equipmentCollection,
  inspectionsCollection,
  monthlyReportsCollection,
  observationsCollection,
  occurrencesCollection,
  personnelCollection,
  sitesCollection,
  trainingsCollection,
} from "@/lib/stores";
import type { ReportConfiguration, ReportDocument } from "@/types/report";

/** Sources lues dans les collections existantes (aucun jeu de données propre aux rapports). */
export function liveSources(): ReportSources {
  return {
    observations: observationsCollection.items(),
    equipment: equipmentCollection.items(),
    documents: documentsCollection.items(),
    inspections: inspectionsCollection.items(),
    occurrences: occurrencesCollection.items(),
    people: personnelCollection.items(),
    trainings: trainingsCollection.items(),
    monthlyReports: monthlyReportsCollection.items(),
    sites: sitesCollection.items(),
  };
}

/** Les données de démonstration sont datées par rapport au jour réel : même référence ici. */
export const TODAY = todayIso();

let counter = 0;
export function generate(patch: Partial<ReportConfiguration> = {}, sources: ReportSources = liveSources(), today = TODAY): ReportDocument {
  counter += 1;
  const base = defaultConfiguration(today, patch.reportType ?? "global");
  return generateReport({ ...base, ...patch }, sources, {
    id: `rpt-test-${counter}`,
    reference: `RAP-TEST-${counter}`,
    generatedAt: `${today}T10:00:00.000Z`,
    today,
  });
}

export function tableOf(doc: ReportDocument, id: string) {
  const t = doc.tables.find((x) => x.id === id);
  if (!t) throw new Error(`table ${id} absente`);
  return t;
}

export function metricOf(doc: ReportDocument, id: string) {
  for (const s of doc.sections) for (const m of s.metrics) if (m.id === id) return m;
  throw new Error(`indicateur ${id} absent`);
}
