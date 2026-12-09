/**
 * Statistiques d'observations et anomalies détectées en inspection (v1.3.0).
 */
import { DOMAINS } from "@/data/config";
import type { Equipment } from "@/types/equipment";
import type { AnomalyObservation, Domain, IsoDate, Observation, Status } from "@/types/observation";

export interface DomainCount {
  domain: Domain;
  total: number;
  anomalies: number;
  goodPractices: number;
}

export interface DomainSummary {
  total: number;
  domains: DomainCount[];
}

/** Répartition par domaine ; la somme des domaines est toujours égale au total. */
export function domainSummary(observations: Observation[]): DomainSummary {
  const domains = DOMAINS.map((domain) => {
    const list = observations.filter((o) => o.domain === domain);
    const anomalies = list.filter((o) => o.type === "anomalie").length;
    return { domain, total: list.length, anomalies, goodPractices: list.length - anomalies };
  });
  return { total: observations.length, domains };
}

export type AnomalyBucket = "À traiter" | "En cours" | "Clôturée";
export const ANOMALY_BUCKETS: AnomalyBucket[] = ["À traiter", "En cours", "Clôturée"];

/** « À valider » (correction déclarée, en attente de validation) est regroupé avec « En cours ». */
export function anomalyBucket(status: Status): AnomalyBucket {
  if (status === "Clôturée") return "Clôturée";
  if (status === "À traiter") return "À traiter";
  return "En cours";
}

export function isInspectionAnomaly(o: Observation): o is AnomalyObservation & { source: NonNullable<Observation["source"]> } {
  return o.type === "anomalie" && o.source?.kind === "inspection";
}

export interface InspectionAnomalyRow {
  observation: AnomalyObservation;
  equipmentName: string;
  equipmentReference: string;
  /** « actif », « archivé » ou « supprimé » (matériel introuvable). */
  equipmentState: "active" | "archived" | "missing";
  description: string;
  responsible: string;
  dueDate: IsoDate | null;
  status: Status;
  bucket: AnomalyBucket;
}

export interface InspectionAnomalySummary {
  rows: InspectionAnomalyRow[];
  counts: Record<AnomalyBucket, number>;
  /** dont « À valider » (compté dans « En cours »). */
  awaitingValidation: number;
  unresolved: number;
}

export function inspectionAnomalies(observations: Observation[], equipment: Equipment[]): InspectionAnomalySummary {
  const byId = new Map(equipment.map((e) => [e.id, e]));
  const counts: Record<AnomalyBucket, number> = { "À traiter": 0, "En cours": 0, Clôturée: 0 };
  let awaitingValidation = 0;
  const rows: InspectionAnomalyRow[] = [];
  for (const o of observations) {
    if (!isInspectionAnomaly(o)) continue;
    const eq = byId.get(o.source.equipmentId);
    const bucket = anomalyBucket(o.status);
    counts[bucket] += 1;
    if (o.status === "À valider") awaitingValidation += 1;
    rows.push({
      observation: o,
      equipmentName: eq?.name || o.source.equipmentName || "Matériel inconnu",
      equipmentReference: eq?.reference || o.source.equipmentReference || "—",
      equipmentState: !eq ? "missing" : eq.archived ? "archived" : "active",
      description: o.description,
      responsible: o.responsible,
      dueDate: o.dueDate,
      status: o.status,
      bucket,
    });
  }
  const order: Record<AnomalyBucket, number> = { "À traiter": 0, "En cours": 1, Clôturée: 2 };
  rows.sort(
    (a, b) =>
      order[a.bucket] - order[b.bucket] ||
      (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") ||
      a.observation.id.localeCompare(b.observation.id),
  );
  return { rows, counts, awaitingValidation, unresolved: counts["À traiter"] + counts["En cours"] };
}
