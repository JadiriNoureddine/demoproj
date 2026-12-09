/**
 * Génération d'un rapport (v1.5.0) : fonction pure, sans accès au navigateur.
 *
 * Les données proviennent exclusivement des collections existantes ; les indicateurs réutilisent
 * les fonctions du tableau de bord (filtres, conformité, réalisation des échéances, bilans
 * mensuels, TF / TG, documents, formations). Le document produit est autonome : il ne contient
 * que des valeurs et des libellés figés, jamais de référence vers des données vivantes (hormis
 * les références d'images, remplacées par des copies lors de l'enregistrement).
 */
import { CATEGORIES, PRIORITIES, STATUSES } from "@/data/config";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABELS, EQUIPMENT_KIND_LABELS } from "@/data/equipment-config";
import { TRAINING_STATE_LABELS } from "@/data/personnel-config";
import {
  REPORT_CALCULATION_VERSION,
  REPORT_MAX_PHOTOS,
  REPORT_SECTION_LABELS,
  REPORT_TYPE_LABELS,
} from "@/data/report-config";
import { TRAINING_CATEGORIES } from "@/data/training-categories";
import { documentSummary } from "@/lib/dashboard/documents";
import { filterDashboardInspections, filterDashboardObservations } from "@/lib/dashboard/filters";
import { formatMeasure, formatPercent, formatRate } from "@/lib/dashboard/format";
import { completionKpi, conformityKpi } from "@/lib/dashboard/inspections";
import { monthLongLabel } from "@/lib/dashboard/monthly";
import { anomalyBucket, ANOMALY_BUCKETS, domainSummary } from "@/lib/dashboard/observations";
import { formatDate } from "@/lib/dates";
import { documentStatus, documentsByType } from "@/lib/equipment/documents";
import { isOverdue } from "@/lib/observation-utils";
import { indexTrainings, isActive, matrixName, trainingKey, trainingStatus } from "@/lib/personnel/personnel-logic";
import { effectiveSections, reportTitle } from "@/lib/reports/report-config";
import { monthLabel, periodMonthly, reportScope, type PeriodMonthly } from "@/lib/reports/report-filters";
import { isSelectable, siteDisplayName } from "@/lib/sites/site-logic";
import type { StatusTone } from "@/lib/expiration";
import type { Equipment, EquipmentDocument, Inspection, InspectionOccurrence } from "@/types/equipment";
import type { MonthlyReport } from "@/types/monthly-report";
import type { AnomalyObservation, Observation } from "@/types/observation";
import type { Person, PersonTraining } from "@/types/personnel";
import type {
  ReportCell,
  ReportChart,
  ReportColumn,
  ReportConfiguration,
  ReportDocument,
  ReportMetric,
  ReportPhotoEntry,
  ReportSection,
  ReportTable,
  ReportTableId,
} from "@/types/report";
import type { ConstructionSite } from "@/types/site";

export interface ReportSources {
  observations: Observation[];
  equipment: Equipment[];
  documents: EquipmentDocument[];
  inspections: Inspection[];
  occurrences: InspectionOccurrence[];
  people: Person[];
  trainings: PersonTraining[];
  monthlyReports: MonthlyReport[];
  sites: ConstructionSite[];
}

export interface GenerateOptions {
  id: string;
  reference: string;
  /** Horodatage ISO de la génération. */
  generatedAt: string;
  /** Date locale de génération (AAAA-MM-JJ). */
  today: string;
}

const nf = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const n = (v: number) => nf.format(v);
const plural = (count: number, one: string, many: string) => `${n(count)} ${count > 1 ? many : one}`;

// ---------------------------------------------------------------- Colonnes

const col = (key: string, label: string, kind: ReportColumn["kind"], width: number, extra: Partial<ReportColumn> = {}): ReportColumn => ({
  key,
  label,
  kind,
  width,
  ...extra,
});

function table(
  id: ReportTableId,
  title: string,
  sheetName: string,
  fileLabel: string,
  columns: ReportColumn[],
  rows: ReportCell[][],
  emptyLabel = "Aucune donnée pour ce périmètre et cette période.",
): ReportTable {
  return { id, title, sheetName, fileLabel, columns, rows, emptyLabel };
}

function metric(id: string, label: string, value: number | null, kind: ReportMetric["kind"], extra: Partial<ReportMetric> = {}): ReportMetric {
  return { id, label, value, kind, missingLabel: kind === "measure" ? "À renseigner" : "N/D", ...extra };
}

function chart(id: string, title: string, unit: string, data: Array<[string, number]>, reconcilesWith?: string): ReportChart {
  return { id, title, unit, data: data.map(([label, value]) => ({ label, value })), reconcilesWith };
}

function countBy<T>(list: T[], key: (item: T) => string, order: readonly string[] = []): Array<[string, number]> {
  const map = new Map<string, number>(order.map((k) => [k, 0]));
  for (const item of list) {
    const k = key(item);
    map.set(k, (map.get(k) ?? 0) + 1);
  }
  const entries = [...map.entries()];
  return order.length ? entries.filter(([k, v]) => v > 0 || order.includes(k)) : entries.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr"));
}

const isAnomalyObs = (o: Observation): o is AnomalyObservation => o.type === "anomalie";

/** Statut affiché d'une observation ; « en retard » est écrit en toutes lettres (lisible en niveaux de gris). */
function observationStatus(o: Observation, today: string): string {
  if (!isAnomalyObs(o)) return "Bonne pratique";
  return isOverdue(o, today) ? `${o.status} · en retard` : o.status;
}

const TONE_ORDER: Record<StatusTone, number> = { red: 0, orange: 1, green: 2, grey: 3 };

// ---------------------------------------------------------------- Calculs par domaine

interface ObservationFacts {
  list: Observation[];
  anomalies: AnomalyObservation[];
  goodPractices: number;
  closed: number;
  open: number;
  overdue: number;
  fromInspection: number;
  closureRate: number | null;
}

/** Taux de clôture = anomalies clôturées / anomalies × 100 (bonnes pratiques exclues). */
export function closureRate(anomalies: Pick<AnomalyObservation, "status">[]): number | null {
  if (!anomalies.length) return null;
  return (anomalies.filter((a) => a.status === "Clôturée").length / anomalies.length) * 100;
}

function observationFacts(list: Observation[], today: string): ObservationFacts {
  const anomalies = list.filter(isAnomalyObs);
  const closed = anomalies.filter((a) => a.status === "Clôturée").length;
  return {
    list,
    anomalies,
    goodPractices: list.length - anomalies.length,
    closed,
    open: anomalies.length - closed,
    overdue: anomalies.filter((a) => isOverdue(a, today)).length,
    fromInspection: anomalies.filter((a) => a.source?.kind === "inspection").length,
    closureRate: closureRate(anomalies),
  };
}

interface EquipmentFacts {
  active: Equipment[];
  archivedCount: number;
  docCounts: Record<StatusTone, number>;
  docTotal: number;
  overdueInspections: number;
  openAnomalies: number;
  rows: Array<{ e: Equipment; open: number }>;
  docRows: ReportCell[][];
}

function equipmentFacts(src: ReportSources, siteId: string, today: string, siteName: (id: string) => string): EquipmentFacts {
  const inSite = src.equipment.filter((e) => !siteId || e.site === siteId);
  const active = inSite.filter((e) => !e.archived).sort((a, b) => a.reference.localeCompare(b.reference, "fr"));
  const summary = documentSummary(src.equipment, src.documents, siteId, today);
  const openByEquipment = new Map<string, number>();
  for (const o of src.observations) {
    if (isAnomalyObs(o) && o.status !== "Clôturée" && o.source?.kind === "inspection") {
      openByEquipment.set(o.source.equipmentId, (openByEquipment.get(o.source.equipmentId) ?? 0) + 1);
    }
  }
  const rows = active.map((e) => ({ e, open: openByEquipment.get(e.id) ?? 0 }));
  const docRows: Array<{ tone: StatusTone; cells: ReportCell[] }> = [];
  for (const e of active) {
    const byType = documentsByType(src.documents, e.id);
    for (const type of DOCUMENT_TYPES) {
      const doc = byType[type];
      const status = documentStatus(doc, today);
      const days = status.daysRemaining;
      const label =
        status.tone === "orange" && days !== null ? `${status.label} · ${days === 0 ? "aujourd'hui" : `dans ${days} j`}` : status.tone === "red" && days !== null ? `${status.label} · depuis ${-days} j` : status.label;
      docRows.push({
        tone: status.tone,
        cells: [e.reference, e.name, siteName(e.site), e.company, DOCUMENT_TYPE_LABELS[type], doc?.state === "avec_echeance" ? doc.expirationDate : null, label],
      });
    }
  }
  docRows.sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone]);
  return {
    active,
    archivedCount: inSite.length - active.length,
    docCounts: summary.counts,
    docTotal: summary.total,
    overdueInspections: active.filter((e) => e.nextInspectionDate && e.nextInspectionDate < today).length,
    openAnomalies: rows.reduce((a, r) => a + r.open, 0),
    rows,
    docRows: docRows.map((r) => r.cells),
  };
}

interface PersonnelFacts {
  people: Person[];
  tones: Record<StatusTone, number>;
  byLabel: Array<[string, number]>;
  notConcerned: number;
  toFill: number;
  configured: number;
  personRows: ReportCell[][];
  trainingRows: ReportCell[][];
}

function personnelFacts(src: ReportSources, siteId: string, today: string, siteName: (id: string) => string): PersonnelFacts {
  // Les fiches supprimées (corbeille) sont exclues de l'effectif et des synthèses.
  const people = src.people.filter((p) => isActive(p) && (!siteId || p.siteId === siteId)).sort((a, b) => matrixName(a).localeCompare(matrixName(b), "fr"));
  const index = indexTrainings(src.trainings);
  const tones: Record<StatusTone, number> = { green: 0, orange: 0, red: 0, grey: 0 };
  const labels = new Map<string, number>();
  let notConcerned = 0;
  let toFill = 0;
  const personRows: ReportCell[][] = [];
  const trainingRows: Array<{ tone: StatusTone; cells: ReportCell[] }> = [];
  for (const p of people) {
    const counts = { green: 0, orange: 0, red: 0, notConcerned: 0, toFill: 0 };
    for (const c of TRAINING_CATEGORIES) {
      const t = index.get(trainingKey(p.id, c.id));
      const status = trainingStatus(t, today);
      tones[status.tone] += 1;
      labels.set(status.label, (labels.get(status.label) ?? 0) + 1);
      const state = t?.state ?? "a_renseigner";
      if (state === "non_concerne") {
        notConcerned += 1;
        counts.notConcerned += 1;
        continue;
      }
      if (state === "a_renseigner") {
        toFill += 1;
        counts.toFill += 1;
        continue;
      }
      if (status.tone === "green") counts.green += 1;
      else if (status.tone === "orange") counts.orange += 1;
      else if (status.tone === "red") counts.red += 1;
      trainingRows.push({
        tone: status.tone,
        cells: [matrixName(p), p.jobTitle, p.company, siteName(p.siteId), c.label, state === "avec_echeance" ? (t?.expirationDate ?? null) : null, status.label],
      });
    }
    personRows.push([matrixName(p), p.jobTitle, p.company, siteName(p.siteId), counts.green, counts.orange, counts.red, counts.notConcerned, counts.toFill]);
  }
  trainingRows.sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone]);
  const order = ["Expiré", TRAINING_STATE_LABELS.manquant, "Échéance proche", "Valide", TRAINING_STATE_LABELS.ok_sans_echeance, TRAINING_STATE_LABELS.non_concerne, TRAINING_STATE_LABELS.a_renseigner];
  const byLabel = order.map((l) => [l, labels.get(l) ?? 0] as [string, number]);
  return {
    people,
    tones,
    byLabel,
    notConcerned,
    toFill,
    configured: people.length * TRAINING_CATEGORIES.length - notConcerned - toFill,
    personRows,
    trainingRows: trainingRows.map((r) => r.cells),
  };
}

// ---------------------------------------------------------------- Générateur

/** Types de données couverts par un type de rapport (base du résumé et des indicateurs). */
const TYPE_DOMAINS: Record<ReportConfiguration["reportType"], Array<"observations" | "anomalies" | "inspections" | "equipment" | "personnel" | "monthly">> = {
  global: ["observations", "anomalies", "inspections", "equipment", "personnel", "monthly"],
  observations: ["observations"],
  anomalies: ["anomalies"],
  inspections: ["inspections"],
  equipment: ["equipment"],
  personnel: ["personnel"],
};

export function generateReport(config: ReportConfiguration, src: ReportSources, options: GenerateOptions): ReportDocument {
  const { today } = options;
  const scope = reportScope(config);
  const siteId = scope.site;
  const siteName = (id: string) => siteDisplayName(src.sites, id);
  const siteLabel = config.siteId ? siteName(config.siteId) : "Tous les chantiers";
  const sections = effectiveSections(config);
  const domains = TYPE_DOMAINS[config.reportType];
  const has = (d: (typeof domains)[number]) => domains.includes(d);
  const periodText = `du ${formatDate(config.startDate)} au ${formatDate(config.endDate)}`;
  const statusNote = `Statuts des observations à la date de génération (${formatDate(today)}).`;

  // --- Données
  const obs = observationFacts(
    filterDashboardObservations(src.observations, scope).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)),
    today,
  );
  const inspections = filterDashboardInspections(src.inspections, scope).sort((a, b) => a.inspectionDate.localeCompare(b.inspectionDate) || a.id.localeCompare(b.id));
  const conformity = conformityKpi(inspections);
  const completion = completionKpi(src.occurrences, scope, today);
  const needEquipment = has("equipment");
  const eq = needEquipment ? equipmentFacts(src, siteId, today, siteName) : null;
  const staff = has("personnel") ? personnelFacts(src, siteId, today, siteName) : null;
  const activeSiteIds = src.sites.filter(isSelectable).map((s) => s.id);
  const monthly: PeriodMonthly | null = has("monthly") ? periodMonthly(src.monthlyReports, config.siteId, activeSiteIds, config.startDate, config.endDate) : null;

  const tables: ReportTable[] = [];
  const addTable = (t: ReportTable) => {
    if (!tables.some((x) => x.id === t.id)) tables.push(t);
    return t.id;
  };

  // --- Tableaux
  const observationsTable = () =>
    addTable(
      table(
        "observations",
        "Détail des observations",
        "Observations",
        "Observations",
        [
          col("ref", "Référence", "text", 16),
          col("date", "Date", "date", 12),
          col("site", "Chantier", "text", 24, { wrap: true }),
          col("domain", "Domaine", "text", 16),
          col("description", "Description", "text", 50, { wrap: true }),
          col("type", "Type", "text", 16),
          col("priority", "Priorité", "text", 11),
          col("responsible", "Responsable", "text", 28, { wrap: true }),
          col("due", "Échéance", "date", 12),
          col("status", "Statut", "text", 20),
        ],
        obs.list.map((o) => {
          const a = isAnomalyObs(o) ? o : null;
          return [
            o.id,
            o.date,
            siteName(o.site),
            o.domain,
            o.description,
            a ? "À corriger" : "Bonne pratique",
            a?.priority ?? null,
            a ? a.responsible || "À affecter" : null,
            a?.dueDate ?? null,
            observationStatus(o, today),
          ];
        }),
        "Aucune observation enregistrée pour ce périmètre et cette période.",
      ),
    );

  const anomaliesTable = () =>
    addTable(
      table(
        "anomalies",
        "Détail des anomalies et actions correctives",
        "Anomalies",
        "Anomalies",
        [
          col("ref", "Référence", "text", 16),
          col("description", "Description", "text", 44, { wrap: true }),
          col("source", "Source", "text", 22, { wrap: true }),
          col("priority", "Priorité", "text", 11),
          col("responsible", "Responsable", "text", 28, { wrap: true }),
          col("due", "Échéance", "date", 12),
          col("status", "Statut", "text", 20),
          col("action", "Action corrective", "text", 40, { wrap: true }),
        ],
        obs.anomalies.map((a) => [
          a.id,
          a.description,
          a.source?.kind === "inspection" ? `Inspection · ${a.source.equipmentReference}` : "Observation terrain",
          a.priority,
          a.responsible || "À affecter",
          a.dueDate,
          observationStatus(a, today),
          a.correction?.description ?? null,
        ]),
        "Aucune anomalie enregistrée pour ce périmètre et cette période.",
      ),
    );

  const inspectionTables = () => {
    addTable(
      table(
        "inspections",
        "Détail des inspections",
        "Inspections",
        "Inspections",
        [
          col("ref", "Référence", "text", 16),
          col("equipment", "Équipement", "text", 32, { wrap: true }),
          col("site", "Chantier", "text", 24, { wrap: true }),
          col("date", "Date", "date", 12),
          col("ok", "Conforme", "number", 11),
          col("nc", "Non conforme", "number", 13),
          col("na", "Non applicable", "number", 14),
          col("rate", "Conformité", "percent", 12, { missingLabel: "N/D" }),
        ],
        inspections.map((i) => {
          const k = conformityKpi([i]);
          return [i.id, `${i.equipment.name} · ${i.equipment.reference}`, siteName(i.equipment.site), i.inspectionDate, k.conforming, k.nonConforming, k.notApplicable, k.rate];
        }),
        "Aucune inspection réalisée pour ce périmètre et cette période.",
      ),
    );
    const byId = new Map(src.observations.map((o) => [o.id, o]));
    const rows: ReportCell[][] = [];
    for (const i of inspections) {
      for (const r of i.results) {
        if (r.result !== "non_conforme") continue;
        const o = r.observationId ? byId.get(r.observationId) : undefined;
        const a = o && isAnomalyObs(o) ? o : null;
        rows.push([
          r.observationId ?? "—",
          i.id,
          `${i.equipment.name} · ${i.equipment.reference}`,
          `${r.checkpointNumber}. ${r.checkpointLabel}`,
          a?.priority ?? r.priority ?? null,
          a ? a.responsible || "À affecter" : null,
          a?.dueDate ?? null,
          a ? observationStatus(a, today) : "Observation introuvable",
        ]);
      }
    }
    addTable(
      table(
        "inspectionAnomalies",
        "Anomalies liées aux inspections",
        "Anomalies inspections",
        "Anomalies-inspections",
        [
          col("ref", "Observation", "text", 16),
          col("inspection", "Inspection", "text", 16),
          col("equipment", "Équipement", "text", 30, { wrap: true }),
          col("checkpoint", "Point de contrôle", "text", 40, { wrap: true }),
          col("priority", "Priorité", "text", 11),
          col("responsible", "Responsable", "text", 28, { wrap: true }),
          col("due", "Échéance", "date", 12),
          col("status", "Statut actuel", "text", 20),
        ],
        rows,
        "Aucun point non conforme sur les inspections de la période.",
      ),
    );
  };

  // --- Indicateurs
  const obsMetrics = (kind: "observations" | "anomalies"): ReportMetric[] =>
    kind === "observations"
      ? [
          metric("obs-total", "Observations", obs.list.length, "count"),
          metric("obs-anomalies", "Anomalies", obs.anomalies.length, "count"),
          metric("obs-good", "Bonnes pratiques", obs.goodPractices, "count"),
          metric("obs-closure", "Taux de clôture des anomalies", obs.closureRate, "percent", { detail: `${n(obs.closed)} / ${n(obs.anomalies.length)} clôturées` }),
          metric("obs-open", "Anomalies non clôturées", obs.open, "count", { tone: obs.open ? "warning" : "neutral" }),
          metric("obs-overdue", "Anomalies en retard", obs.overdue, "count", { tone: obs.overdue ? "danger" : "neutral", detail: "à la date de génération" }),
        ]
      : [
          metric("an-total", "Anomalies (observations à corriger)", obs.anomalies.length, "count"),
          metric("an-open", "Ouvertes", obs.open, "count", { tone: obs.open ? "warning" : "neutral" }),
          metric("an-closed", "Clôturées", obs.closed, "count"),
          metric("an-overdue", "En retard", obs.overdue, "count", { tone: obs.overdue ? "danger" : "neutral", detail: "à la date de génération" }),
          metric("an-closure", "Taux de clôture", obs.closureRate, "percent", { detail: `${n(obs.closed)} / ${n(obs.anomalies.length)}` }),
          metric("an-inspection", "Issues d'inspections", obs.fromInspection, "count", { detail: `${n(obs.anomalies.length - obs.fromInspection)} observations terrain` }),
        ];

  const inspectedItems = () => {
    const kinds = new Map(src.equipment.map((e) => [e.id, e.kind]));
    const ids = new Set(inspections.map((i) => i.equipmentId));
    let zones = 0;
    for (const id of ids) if (kinds.get(id) === "zone") zones += 1;
    return { total: ids.size, zones, materials: ids.size - zones };
  };

  const inspectionMetrics = (): ReportMetric[] => {
    const items = inspectedItems();
    return [
      metric("ins-count", "Inspections réalisées", inspections.length, "count"),
      metric("ins-items", "Équipements et zones inspectés", items.total, "count", { detail: `${plural(items.materials, "matériel", "matériels")} · ${plural(items.zones, "zone", "zones")}` }),
      metric("ins-ok", "Points conformes", conformity.conforming, "count"),
      metric("ins-nc", "Points non conformes", conformity.nonConforming, "count", { tone: conformity.nonConforming ? "warning" : "neutral" }),
      metric("ins-na", "Points non applicables", conformity.notApplicable, "count", { detail: "exclus du taux" }),
      metric("ins-conformity", "Taux de conformité", conformity.rate, "percent", { detail: "conformes / (conformes + non conformes)" }),
      metric("ins-completion", "Échéances réalisées", completion.rate, "percent", {
        detail: completion.due ? `${n(completion.completed)} / ${n(completion.due)} échéances` : "aucune échéance enregistrée sur la période",
      }),
    ];
  };

  const equipmentMetrics = (f: EquipmentFacts): ReportMetric[] => [
    metric("eq-count", "Équipements actifs", f.active.length, "count"),
    metric("eq-valid", "Documents valides", f.docCounts.green, "count", { detail: `sur ${n(f.docTotal)} emplacements` }),
    metric("eq-soon", "Échéances sous 10 jours", f.docCounts.orange, "count", { tone: f.docCounts.orange ? "warning" : "neutral" }),
    metric("eq-red", "Documents expirés ou manquants", f.docCounts.red, "count", { tone: f.docCounts.red ? "danger" : "neutral" }),
    metric("eq-grey", "Non applicables / à renseigner", f.docCounts.grey, "count"),
    metric("eq-late", "Inspections en retard", f.overdueInspections, "count", { tone: f.overdueInspections ? "danger" : "neutral" }),
    metric("eq-open", "Anomalies ouvertes liées", f.openAnomalies, "count", { tone: f.openAnomalies ? "warning" : "neutral" }),
  ];

  const personnelMetrics = (f: PersonnelFacts): ReportMetric[] => [
    metric("staff-count", "Personnes actives", f.people.length, "count"),
    metric("staff-valid", "Rubriques valides", f.tones.green, "count", { detail: "valides ou OK sans échéance" }),
    metric("staff-soon", "Échéances sous 10 jours", f.tones.orange, "count", { tone: f.tones.orange ? "warning" : "neutral" }),
    metric("staff-red", "Expirées ou manquantes", f.tones.red, "count", { tone: f.tones.red ? "danger" : "neutral" }),
    metric("staff-nc", "Non concerné", f.notConcerned, "count"),
    metric("staff-fill", "À renseigner", f.toFill, "count"),
  ];

  const monthlyMetrics = (m: PeriodMonthly): ReportMetric[] => {
    const detail = !m.months.length ? "aucun mois complet dans la période" : m.isComplete ? `${plural(m.months.length, "mois complet", "mois complets")}` : "bilans incomplets";
    const t = m.totals;
    return [
      metric("m-workforce", "Effectif moyen", t.averageWorkforce, "measure", { detail }),
      metric("m-hours", "Heures travaillées", t.workedHours, "measure", { detail }),
      metric("m-incidents", "Incidents", t.incidents, "measure"),
      metric("m-lta", "Accidents avec arrêt", t.nonFatalLostTimeAccidents, "measure"),
      metric("m-fatal", "Accidents mortels", t.fatalAccidents, "measure"),
      metric("m-tf", "Taux de fréquence (TF)", m.frequencyRate, "rate", { detail: "par million d'heures" }),
      metric("m-tg", "Taux de gravité (TG)", m.severityRate, "rate", { detail: "par millier d'heures" }),
    ];
  };

  const monthlyNotices = (m: PeriodMonthly): string[] => {
    const notes: string[] = [];
    if (!m.months.length) notes.push("La période ne contient aucun mois calendaire complet : les indicateurs mensuels (effectif, heures, accidents, TF, TG) ne sont pas calculés.");
    if (m.partialMonths.length) notes.push(`Mois partiels exclus des indicateurs mensuels (aucun prorata) : ${m.partialMonths.map(monthLabel).join(", ")}.`);
    if (m.incompleteMonths.length) notes.push(`Bilans mensuels incomplets pour : ${m.incompleteMonths.map(monthLabel).join(", ")}. Les totaux concernés sont « À renseigner » et les taux ne sont pas calculés.`);
    return notes;
  };

  const monthlyTable = (m: PeriodMonthly) =>
    addTable(
      table(
        "monthly",
        "Bilans mensuels (mois complets de la période)",
        "Bilans mensuels",
        "Bilans-mensuels",
        [
          col("month", "Mois", "text", 16),
          col("coverage", "Bilans reçus", "text", 12),
          col("workforce", "Effectif moyen", "number", 14, { missingLabel: "À renseigner" }),
          col("hours", "Heures travaillées", "number", 16, { missingLabel: "À renseigner" }),
          col("incidents", "Incidents", "number", 11, { missingLabel: "À renseigner" }),
          col("noLost", "Accidents sans arrêt", "number", 14, { missingLabel: "À renseigner" }),
          col("lost", "Accidents avec arrêt", "number", 14, { missingLabel: "À renseigner" }),
          col("fatal", "Accidents mortels", "number", 12, { missingLabel: "À renseigner" }),
          col("days", "Journées perdues", "number", 12, { missingLabel: "À renseigner" }),
          col("tf", "TF", "number", 10, { missingLabel: "N/D" }),
          col("tg", "TG", "number", 10, { missingLabel: "N/D" }),
        ],
        m.months.map((a) => [
          monthLongLabel(a.year, a.month),
          `${a.reportsFound} / ${a.sitesExpected}`,
          a.complete.averageWorkforce,
          a.complete.workedHours,
          a.complete.incidents,
          a.complete.accidentsWithoutLostTime,
          a.complete.nonFatalLostTimeAccidents,
          a.complete.fatalAccidents,
          a.complete.lostDays,
          a.frequencyRate === null ? null : Number(a.frequencyRate.toFixed(2)),
          a.severityRate === null ? null : Number(a.severityRate.toFixed(2)),
        ]),
        "Aucun mois calendaire complet dans la période sélectionnée.",
      ),
    );

  // --- Sections
  const built: ReportSection[] = [];
  const section = (id: ReportSection["id"], extra: Partial<ReportSection>): void => {
    built.push({ id, title: REPORT_SECTION_LABELS[id], asOfGeneration: false, paragraphs: [], notices: [], metrics: [], charts: [], tableIds: [], ...extra });
  };

  for (const id of sections) {
    switch (id) {
      case "cover":
      case "summary":
        break;
      case "kpi": {
        const metrics: ReportMetric[] = [];
        const notices: string[] = [];
        const tableIds: ReportTableId[] = [];
        const charts: ReportChart[] = [];
        if (config.reportType === "global") {
          metrics.push(
            metric("g-obs", "Observations", obs.list.length, "count", { detail: `${plural(obs.anomalies.length, "anomalie", "anomalies")} · ${plural(obs.goodPractices, "bonne pratique", "bonnes pratiques")}` }),
            metric("g-closure", "Taux de clôture des anomalies", obs.closureRate, "percent", { detail: `${n(obs.closed)} / ${n(obs.anomalies.length)}` }),
            metric("g-overdue", "Anomalies en retard", obs.overdue, "count", { tone: obs.overdue ? "danger" : "neutral" }),
            metric("g-ins", "Inspections réalisées", inspections.length, "count"),
            metric("g-conf", "Taux de conformité", conformity.rate, "percent"),
            metric("g-completion", "Échéances réalisées", completion.rate, "percent", { detail: completion.due ? `${n(completion.completed)} / ${n(completion.due)}` : "aucune échéance enregistrée" }),
          );
          if (eq) metrics.push(metric("g-docs", "Documents expirés ou manquants", eq.docCounts.red, "count", { tone: eq.docCounts.red ? "danger" : "neutral", detail: "à la date de génération" }));
          if (staff) metrics.push(metric("g-train", "Formations expirées ou manquantes", staff.tones.red, "count", { tone: staff.tones.red ? "danger" : "neutral", detail: "à la date de génération" }));
          if (monthly) {
            metrics.push(...monthlyMetrics(monthly));
            notices.push(...monthlyNotices(monthly));
            tableIds.push(monthlyTable(monthly));
            const withHours = monthly.months.filter((m) => m.complete.workedHours !== null);
            if (withHours.length) charts.push(chart("monthly-hours", "Heures travaillées par mois", "heures", withHours.map((m) => [monthLongLabel(m.year, m.month), m.complete.workedHours as number]), "monthly"));
          }
        } else if (config.reportType === "observations") metrics.push(...obsMetrics("observations"));
        else if (config.reportType === "anomalies") metrics.push(...obsMetrics("anomalies"));
        else if (config.reportType === "inspections") metrics.push(...inspectionMetrics());
        else if (config.reportType === "equipment" && eq) metrics.push(...equipmentMetrics(eq));
        else if (config.reportType === "personnel" && staff) metrics.push(...personnelMetrics(staff));
        section("kpi", {
          metrics,
          notices,
          tableIds,
          charts,
          paragraphs: [`Périmètre : ${siteLabel}, ${periodText}. Formules identiques à celles du module « Indicateurs clés HSE ».`],
        });
        break;
      }
      case "observations": {
        const ds = domainSummary(obs.list);
        section("observations", {
          paragraphs: [
            `${plural(obs.list.length, "observation enregistrée", "observations enregistrées")} : ${plural(obs.anomalies.length, "anomalie", "anomalies")} et ${plural(obs.goodPractices, "bonne pratique", "bonnes pratiques")}. Taux de clôture des anomalies : ${formatPercent(obs.closureRate)}.`,
          ],
          notices: [statusNote],
          charts: [
            chart("obs-domain", "Répartition par domaine", "observations", ds.domains.map((d) => [d.domain, d.total]), "observations"),
            chart("obs-status", "Répartition par statut", "observations", countBy(obs.list, (o) => (isAnomalyObs(o) ? o.status : "Bonne pratique"), [...STATUSES, "Bonne pratique"]), "observations"),
            chart("obs-category", "Répartition par catégorie", "observations", countBy(obs.list, (o) => o.category, CATEGORIES).filter(([, v]) => v > 0), "observations"),
            chart("obs-priority", "Anomalies par priorité", "anomalies", countBy(obs.anomalies, (o) => o.priority, PRIORITIES), "observations"),
          ],
          tableIds: [observationsTable()],
        });
        break;
      }
      case "anomalies": {
        const responsibles = countBy(obs.anomalies.filter((a) => a.status !== "Clôturée"), (a) => a.responsible || "À affecter");
        section("anomalies", {
          paragraphs: [
            `${plural(obs.anomalies.length, "anomalie", "anomalies")} : ${plural(obs.open, "ouverte", "ouvertes")}, ${plural(obs.closed, "clôturée", "clôturées")}, dont ${plural(obs.overdue, "en retard", "en retard")} à la date de génération. ${plural(obs.fromInspection, "anomalie issue", "anomalies issues")} d'inspections, ${n(obs.anomalies.length - obs.fromInspection)} d'observations terrain.`,
          ],
          notices: [statusNote],
          charts: [
            chart("an-status", "Anomalies par état", "anomalies", ANOMALY_BUCKETS.map((b) => [b, obs.anomalies.filter((a) => anomalyBucket(a.status) === b).length]), "anomalies"),
            chart("an-priority", "Anomalies par priorité", "anomalies", countBy(obs.anomalies, (a) => a.priority, PRIORITIES), "anomalies"),
            ...(responsibles.length ? [chart("an-responsible", "Anomalies non clôturées par responsable", "anomalies", responsibles)] : []),
          ],
          tableIds: [anomaliesTable()],
        });
        break;
      }
      case "inspections": {
        const items = inspectedItems();
        inspectionTables();
        section("inspections", {
          paragraphs: [
            `${plural(inspections.length, "inspection réalisée", "inspections réalisées")} sur ${plural(items.total, "équipement ou zone", "équipements et zones")}. Points de contrôle : ${n(conformity.conforming)} conformes, ${n(conformity.nonConforming)} non conformes, ${n(conformity.notApplicable)} non applicables (exclus du taux). Taux de conformité : ${formatPercent(conformity.rate)}.`,
            completion.due
              ? `Échéances réalisées : ${n(completion.completed)} / ${n(completion.due)} (${formatPercent(completion.rate)}).`
              : "Échéances réalisées : N/D (aucune échéance d'inspection enregistrée sur la période).",
          ],
          notices: ["Les résultats d'inspection sont historiques ; le statut des anomalies liées est celui de la date de génération."],
          charts: [
            chart(
              "ins-conformity",
              "Points de contrôle par résultat",
              "points de contrôle",
              [
                ["Conformes", conformity.conforming],
                ["Non conformes", conformity.nonConforming],
                ["Non applicables", conformity.notApplicable],
              ],
              "inspections",
            ),
          ],
          tableIds: ["inspections", "inspectionAnomalies"],
        });
        break;
      }
      case "equipment": {
        if (!eq) break;
        const inventory = addTable(
          table(
            "equipment",
            "Inventaire des équipements actifs",
            "Équipements",
            "Equipements",
            [
              col("ref", "Référence", "text", 14),
              col("name", "Équipement", "text", 28, { wrap: true }),
              col("kind", "Nature", "text", 10),
              col("site", "Chantier", "text", 24, { wrap: true }),
              col("company", "Société", "text", 16),
              col("manufacturer", "Fabricant", "text", 16),
              col("next", "Prochaine inspection", "date", 14),
              col("open", "Anomalies ouvertes", "number", 12),
            ],
            eq.rows.map(({ e, open }) => [
              e.reference,
              e.nextInspectionDate && e.nextInspectionDate < today ? `${e.name} (inspection en retard)` : e.name,
              EQUIPMENT_KIND_LABELS[e.kind],
              siteName(e.site),
              e.company || null,
              e.manufacturer || null,
              e.nextInspectionDate || null,
              open,
            ]),
            "Aucun équipement actif pour ce périmètre.",
          ),
        );
        const docs = addTable(
          table(
            "documents",
            "Documents des équipements",
            "Documents",
            "Documents",
            [
              col("ref", "Référence", "text", 14),
              col("name", "Équipement", "text", 28, { wrap: true }),
              col("site", "Chantier", "text", 24, { wrap: true }),
              col("company", "Société", "text", 16),
              col("document", "Document", "text", 24),
              col("due", "Échéance", "date", 12),
              col("status", "Statut", "text", 24),
            ],
            eq.docRows,
            "Aucun document à suivre pour ce périmètre.",
          ),
        );
        section("equipment", {
          asOfGeneration: true,
          paragraphs: [
            `${plural(eq.active.length, "équipement actif suivi", "équipements actifs suivis")} ; ${plural(eq.docCounts.red, "document expiré ou manquant", "documents expirés ou manquants")}, ${plural(eq.docCounts.orange, "échéance", "échéances")} dans les 10 jours, ${plural(eq.overdueInspections, "inspection en retard", "inspections en retard")}.`,
            ...(eq.archivedCount ? [`${plural(eq.archivedCount, "équipement archivé exclu", "équipements archivés exclus")} de l'inventaire.`] : []),
          ],
          notices: ["Situation à la date de génération : l'historique des statuts de documents n'est pas conservé et n'est pas reconstitué."],
          charts: [
            chart(
              "eq-docs",
              "Statut des documents",
              "documents",
              [
                ["Valides", eq.docCounts.green],
                ["Échéance sous 10 jours", eq.docCounts.orange],
                ["Expirés ou manquants", eq.docCounts.red],
                ["Non applicables / à renseigner", eq.docCounts.grey],
              ],
              "documents",
            ),
          ],
          tableIds: [inventory, docs],
        });
        break;
      }
      case "personnel": {
        if (!staff) break;
        const people = addTable(
          table(
            "personnel",
            "Personnel actif et synthèse des rubriques",
            "Personnel",
            "Personnel",
            [
              col("name", "Nom et prénom", "text", 24),
              col("job", "Fonction", "text", 20),
              col("company", "Entreprise", "text", 16),
              col("site", "Chantier", "text", 24, { wrap: true }),
              col("green", "Valides", "number", 9),
              col("orange", "Échéance proche", "number", 10),
              col("red", "Expirées / manquantes", "number", 12),
              col("nc", "Non concerné", "number", 10),
              col("todo", "À renseigner", "number", 10),
            ],
            staff.personRows,
            "Aucune personne active pour ce périmètre.",
          ),
        );
        const trainings = addTable(
          table(
            "trainings",
            "Formations et habilitations renseignées",
            "Formations",
            "Formations",
            [
              col("name", "Nom et prénom", "text", 24),
              col("job", "Fonction", "text", 20),
              col("company", "Entreprise", "text", 16),
              col("site", "Chantier", "text", 24, { wrap: true }),
              col("training", "Formation", "text", 34, { wrap: true }),
              col("due", "Échéance", "date", 12),
              col("status", "Statut", "text", 18),
            ],
            staff.trainingRows,
            "Aucune formation renseignée pour ce périmètre.",
          ),
        );
        section("personnel", {
          asOfGeneration: true,
          paragraphs: [
            `${plural(staff.people.length, "personne active", "personnes actives")} (fiches supprimées exclues). Rubriques renseignées : ${n(staff.configured)} ; ${plural(staff.tones.red, "expirée ou manquante", "expirées ou manquantes")}, ${plural(staff.tones.orange, "échéance", "échéances")} dans les 10 jours. Non concerné : ${n(staff.notConcerned)} · à renseigner : ${n(staff.toFill)}.`,
          ],
          notices: [
            "Situation à la date de génération : l'historique des statuts de formation n'est pas conservé et n'est pas reconstitué.",
            "Ni CIN, ni justificatif (certificat médical, pièce d'identité) ne figurent dans ce rapport. Suivi administratif de démonstration : ces statuts ne certifient ni l'aptitude, ni la conformité réglementaire.",
          ],
          charts: [
            chart("staff-status", "Statut des rubriques de formation", "rubriques", staff.byLabel, "personnel"),
            ...(siteId ? [] : [chart("staff-site", "Personnel actif par chantier", "personnes", countBy(staff.people, (p) => siteName(p.siteId)), "personnel")]),
            chart("staff-company", "Personnel actif par entreprise", "personnes", countBy(staff.people, (p) => p.company || "Non renseignée"), "personnel"),
          ],
          tableIds: [people, trainings],
        });
        break;
      }
      case "photos":
        break;
    }
  }

  // --- Photos
  let photos: ReportPhotoEntry[] = [];
  let omittedPhotos = 0;
  if (sections.includes("photos")) {
    const pool = config.reportType === "anomalies" ? obs.anomalies : obs.list;
    const withPhotos = pool.filter((o) => o.photoId || (isAnomalyObs(o) && o.correction?.photoId));
    omittedPhotos = Math.max(0, withPhotos.length - REPORT_MAX_PHOTOS);
    photos = withPhotos.slice(0, REPORT_MAX_PHOTOS).map((o) => ({
      observationId: o.id,
      caption: `${o.id} · ${formatDate(o.date)} · ${siteName(o.site)} — ${o.description}`,
      before: o.photoId,
      after: isAnomalyObs(o) ? (o.correction?.photoId ?? null) : null,
      expectsAfter: isAnomalyObs(o),
    }));
    section("photos", {
      paragraphs: [
        withPhotos.length
          ? `${plural(Math.min(withPhotos.length, REPORT_MAX_PHOTOS), "observation illustrée", "observations illustrées")} (photo du constat et, pour les anomalies, photo de la correction).`
          : "Aucune photo n'est associée aux observations de ce périmètre.",
      ],
      notices: omittedPhotos ? [`${plural(omittedPhotos, "observation illustrée supplémentaire n'est pas incluse", "observations illustrées supplémentaires ne sont pas incluses")} (limite de ${REPORT_MAX_PHOTOS} par rapport).`] : [],
    });
  }

  // --- Résumé exécutif
  const summary: string[] = [];
  const scopeText = `${config.siteId ? `sur le chantier ${siteLabel}` : "sur l'ensemble des chantiers"}, ${periodText}`;
  if (has("observations")) {
    summary.push(
      obs.list.length
        ? `Sur la période sélectionnée (${scopeText}), ${plural(obs.list.length, "observation a été enregistrée", "observations ont été enregistrées")}, dont ${plural(obs.anomalies.length, "anomalie", "anomalies")} et ${plural(obs.goodPractices, "bonne pratique", "bonnes pratiques")}.`
        : `Aucune observation n'a été enregistrée sur la période sélectionnée (${scopeText}).`,
    );
  }
  if (has("observations") || has("anomalies")) {
    if (!has("observations")) {
      summary.push(
        obs.anomalies.length
          ? `Sur la période sélectionnée (${scopeText}), ${plural(obs.anomalies.length, "anomalie a été recensée", "anomalies ont été recensées")}, dont ${n(obs.fromInspection)} issue${obs.fromInspection > 1 ? "s" : ""} d'inspections.`
          : `Aucune anomalie n'a été recensée sur la période sélectionnée (${scopeText}).`,
      );
    }
    if (obs.anomalies.length) {
      summary.push(
        `Parmi les anomalies recensées, ${plural(obs.closed, "est clôturée", "sont clôturées")} et ${plural(obs.open, "reste à traiter", "restent à traiter")}${obs.overdue ? `, dont ${n(obs.overdue)} en retard à la date de génération` : ""} (taux de clôture : ${formatPercent(obs.closureRate)}).`,
      );
    }
  }
  if (has("inspections")) {
    summary.push(
      inspections.length
        ? `${plural(inspections.length, "inspection a été réalisée", "inspections ont été réalisées")} ; le taux de conformité des points de contrôle est de ${formatPercent(conformity.rate)} (${n(conformity.nonConforming)} non conforme${conformity.nonConforming > 1 ? "s" : ""}, points non applicables exclus).${completion.due ? ` Échéances réalisées : ${n(completion.completed)} / ${n(completion.due)}.` : ""}`
        : "Aucune inspection n'a été réalisée sur la période sélectionnée.",
    );
  }
  if (eq) {
    summary.push(
      `À la date de génération, ${plural(eq.active.length, "équipement actif est suivi", "équipements actifs sont suivis")} ; ${plural(eq.docCounts.red, "document est expiré ou manquant", "documents sont expirés ou manquants")} et ${plural(eq.docCounts.orange, "échéance documentaire intervient", "échéances documentaires interviennent")} dans les 10 jours.`,
    );
  }
  if (staff) {
    summary.push(
      `À la date de génération, ${plural(staff.people.length, "personne active est rattachée", "personnes actives sont rattachées")} au périmètre ; ${plural(staff.tones.red, "rubrique de formation est expirée ou manquante", "rubriques de formation sont expirées ou manquantes")} et ${plural(staff.tones.orange, "arrive", "arrivent")} à échéance dans les 10 jours.`,
    );
  }
  if (monthly) {
    if (!monthly.months.length) summary.push("La période ne contient aucun mois calendaire complet : les indicateurs mensuels (effectif, heures travaillées, accidents, TF et TG) ne sont pas calculés.");
    else if (!monthly.isComplete) summary.push(`Les bilans mensuels sont incomplets (${monthly.incompleteMonths.map(monthLabel).join(", ")}) : les taux de fréquence et de gravité de la période ne sont pas calculés.`);
    else
      summary.push(
        `Sur ${plural(monthly.months.length, "mois complet", "mois complets")}, ${formatMeasure(monthly.totals.workedHours)} heures ont été travaillées ; taux de fréquence : ${formatRate(monthly.frequencyRate)}, taux de gravité : ${formatRate(monthly.severityRate)}.`,
      );
    if (monthly.partialMonths.length) summary.push(`Mois partiels exclus des indicateurs mensuels : ${monthly.partialMonths.map(monthLabel).join(", ")}.`);
  }

  const isEmpty =
    (!has("observations") || obs.list.length === 0) &&
    (!has("anomalies") || obs.anomalies.length === 0) &&
    (!has("inspections") || inspections.length === 0) &&
    (!eq || eq.active.length === 0) &&
    (!staff || staff.people.length === 0) &&
    (!monthly || monthly.months.every((m) => m.reportsFound === 0));
  if (isEmpty) summary.unshift("Aucune donnée ne correspond au périmètre et à la période sélectionnés.");

  if (sections.includes("summary")) {
    built.unshift({ id: "summary", title: REPORT_SECTION_LABELS.summary, asOfGeneration: false, paragraphs: summary, notices: [], metrics: [], charts: [], tableIds: [] });
  }

  return {
    id: options.id,
    reference: options.reference,
    configuration: { ...config, selectedSections: sections, includePhotos: sections.includes("photos") },
    typeLabel: REPORT_TYPE_LABELS[config.reportType],
    title: reportTitle(config),
    siteDisplayName: siteLabel,
    generatedAt: options.generatedAt,
    generatedOn: today,
    executiveSummary: summary,
    sections: built,
    tables,
    photos,
    omittedPhotos,
    isEmpty,
    calculationVersion: REPORT_CALCULATION_VERSION,
  };
}
