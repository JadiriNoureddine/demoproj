/**
 * Initialisation et migrations des données locales, exécutées une seule fois
 * avant la première lecture (côté client).
 *
 * - v1.0.0 : graine des observations si la clé est absente (comportement inchangé).
 * - v1.1.0 : graine du module Équipements (matériels, documents, une inspection) et
 *   ajout des 2 observations liées à cette inspection, sans modifier les observations
 *   existantes. Un indicateur dans `meta` garantit que cela n'a lieu qu'une fois.
 *
 * - v1.2.0 : graine du module Personnel (fiches, 24 rubriques par personne, justificatifs
 *   fictifs), une seule fois, uniquement si la clé du personnel est absente.
 *
 * - v1.3.0 : échéances d'inspection planifiées (graine liée à l'inspection de démonstration pour
 *   une première installation ; sinon seule l'échéance courante de chaque matériel actif est
 *   enregistrée, sans reconstituer d'historique) et bilans mensuels de démonstration.
 *
 * - v1.4.0 : annuaire central des chantiers (3 chantiers prédéfinis aux identifiants stables ;
 *   les anciens noms restent des alias et ne sont pas réécrits). Une référence de chantier
 *   inconnue trouvée dans les données est conservée sous forme de chantier « inactif » à compléter.
 *   Collaborateurs et destinataires de démonstration ajoutés une fois, si leurs clés sont absentes.
 *
 * Rien n'est jamais effacé : une donnée illisible est laissée intacte.
 */
import { buildEquipmentSeed } from "@/data/equipment-seed";
import { buildMonthlyReportSeed } from "@/data/monthly-report-seed";
import { buildPersonnelSeed } from "@/data/personnel-seed";
import { buildPredefinedSites, buildSiteMemberSeed, buildSiteRecipientSeed } from "@/data/site-seed";
import { migrationOccurrences } from "@/lib/equipment/occurrences";
import { buildSeedObservations } from "@/data/seed";
import { todayIso } from "@/lib/dates";
import { STORAGE_KEYS } from "@/lib/storage/keys";
import { kvCommit, kvGet } from "@/lib/storage/kv";
import {
  sanitizeEquipment,
  sanitizeInspection,
  sanitizeMonthlyReport,
  sanitizeObservation,
  sanitizeOccurrence,
  sanitizePerson,
} from "@/lib/storage/sanitize";
import type { ConstructionSite } from "@/types/site";
import type { Equipment, InspectionOccurrence } from "@/types/equipment";
import type { Observation } from "@/types/observation";

export const CURRENT_SCHEMA_VERSION = 5;

interface Meta {
  schemaVersion: number;
  equipmentSeeded: boolean;
  personnelSeeded: boolean;
  scheduleInitialized: boolean;
  monthlyReportsSeeded: boolean;
  sitesInitialized: boolean;
}

function readMeta(): Meta {
  try {
    const raw = kvGet(STORAGE_KEYS.meta);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") {
      const m = parsed as Record<string, unknown>;
      return {
        schemaVersion: typeof m.schemaVersion === "number" ? m.schemaVersion : 1,
        equipmentSeeded: m.equipmentSeeded === true,
        personnelSeeded: m.personnelSeeded === true,
        scheduleInitialized: m.scheduleInitialized === true,
        monthlyReportsSeeded: m.monthlyReportsSeeded === true,
        sitesInitialized: m.sitesInitialized === true,
      };
    }
  } catch {
    // Méta illisible : considérée comme absente.
  }
  return { schemaVersion: 1, equipmentSeeded: false, personnelSeeded: false, scheduleInitialized: false, monthlyReportsSeeded: false, sitesInitialized: false };
}

/** Liste lisible, `null` si le contenu est corrompu (il ne sera alors pas réécrit). */
function readObservations(): Observation[] | null {
  const raw = kvGet(STORAGE_KEYS.observations);
  if (raw === null) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.map(sanitizeObservation).filter((o): o is Observation => o !== null);
  } catch {
    return null;
  }
}

/**
 * Mise à niveau v1.3.0 d'un navigateur existant : seule l'échéance courante de chaque matériel
 * actif est enregistrée. `null` si la liste des matériels est illisible (rien n'est écrit).
 */
function readEquipmentForMigration(today: string): InspectionOccurrence[] | null {
  const raw = kvGet(STORAGE_KEYS.equipment);
  if (raw === null) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const list = parsed.map(sanitizeEquipment).filter((e): e is Equipment => e !== null);
    return migrationOccurrences(list, `${today}T00:00:00.000Z`);
  } catch {
    return null;
  }
}

/** Liste relue d'une clé (entrées invalides ignorées) ; vide si absente ou illisible. */
function readList<T>(key: string, sanitize: (v: unknown) => T | null): T[] {
  try {
    const raw = kvGet(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(sanitize).filter((v): v is T => v !== null) : [];
  } catch {
    return [];
  }
}

/**
 * Références de chantier présentes dans les données enregistrées (ou écrites par cette
 * initialisation) ; les anciens noms sont déjà convertis en identifiants par les validations.
 */
function siteReferences(pending: ReadonlyMap<string, string>): Set<string> {
  const listOf = <T,>(key: string, sanitize: (v: unknown) => T | null): T[] => {
    const value = pending.get(key);
    if (value === undefined) return readList(key, sanitize);
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.map(sanitize).filter((v): v is T => v !== null) : [];
    } catch {
      return [];
    }
  };
  const refs = new Set<string>();
  listOf(STORAGE_KEYS.observations, sanitizeObservation).forEach((o) => refs.add(o.site));
  listOf(STORAGE_KEYS.equipment, sanitizeEquipment).forEach((e) => refs.add(e.site));
  listOf(STORAGE_KEYS.inspections, sanitizeInspection).forEach((i) => refs.add(i.equipment.site));
  listOf(STORAGE_KEYS.personnel, sanitizePerson).forEach((p) => refs.add(p.siteId));
  listOf(STORAGE_KEYS.monthlyReports, sanitizeMonthlyReport).forEach((r) => refs.add(r.siteId));
  listOf(STORAGE_KEYS.inspectionSchedule, sanitizeOccurrence).forEach((o) => refs.add(o.site));
  return refs;
}

/** Annuaire initial : chantiers prédéfinis + références inconnues conservées (inactives, à compléter). */
export function initialSiteDirectory(refs: Iterable<string>, now: string): ConstructionSite[] {
  const sites = buildPredefinedSites(now);
  const known = new Set(sites.map((s) => s.id));
  for (const ref of refs) {
    if (known.has(ref)) continue;
    known.add(ref);
    sites.push({
      id: ref,
      name: ref,
      location: "",
      description: "Chantier repris d'une référence existante : informations à compléter.",
      status: "inactif",
      createdAt: now,
      updatedAt: now,
      archivedAt: null,
    });
  }
  return sites;
}

let done = false;

export function runBootstrap(today: string = todayIso()) {
  if (done) return;
  done = true;
  const entries: Array<[string, string]> = [];
  const meta = readMeta();

  let observations = readObservations();
  let observationsChanged = false;
  if (kvGet(STORAGE_KEYS.observations) === null) {
    observations = buildSeedObservations();
    observationsChanged = true;
  }

  let seededOccurrences: InspectionOccurrence[] | null = null;
  if (!meta.equipmentSeeded) {
    if (kvGet(STORAGE_KEYS.equipment) === null) {
      // Observations illisibles : on n'y ajoute rien (pas d'inspection liée).
      const seed = buildEquipmentSeed(today, observations ?? []);
      const linkable = observations !== null;
      entries.push([STORAGE_KEYS.equipment, JSON.stringify(seed.equipment)]);
      entries.push([STORAGE_KEYS.equipmentDocuments, JSON.stringify(seed.documents)]);
      if (linkable) {
        const already = new Set(observations!.map((o) => o.source?.inspectionId).filter(Boolean));
        const fresh = seed.observations.filter((o) => !already.has(o.source?.inspectionId));
        observations = [...fresh, ...observations!];
        observationsChanged = observationsChanged || fresh.length > 0;
        entries.push([STORAGE_KEYS.inspections, JSON.stringify(seed.inspections)]);
      }
      seededOccurrences = linkable ? seed.occurrences : migrationOccurrences(seed.equipment, `${today}T08:00:00.000Z`);
    }
    meta.equipmentSeeded = true;
  }
  if (!meta.personnelSeeded) {
    // Une liste existante (même vide ou illisible) n'est jamais remplacée.
    if (kvGet(STORAGE_KEYS.personnel) === null) {
      const seed = buildPersonnelSeed(today);
      entries.push([STORAGE_KEYS.personnel, JSON.stringify(seed.people)]);
      if (kvGet(STORAGE_KEYS.personnelTrainings) === null) {
        entries.push([STORAGE_KEYS.personnelTrainings, JSON.stringify(seed.trainings)]);
      }
      if (kvGet(STORAGE_KEYS.personnelAttachments) === null) {
        entries.push([STORAGE_KEYS.personnelAttachments, JSON.stringify(seed.attachments)]);
      }
    }
    meta.personnelSeeded = true;
  }
  if (!meta.scheduleInitialized) {
    if (kvGet(STORAGE_KEYS.inspectionSchedule) === null) {
      const occurrences = seededOccurrences ?? readEquipmentForMigration(today);
      if (occurrences) entries.push([STORAGE_KEYS.inspectionSchedule, JSON.stringify(occurrences)]);
    }
    meta.scheduleInitialized = true;
  }
  if (!meta.monthlyReportsSeeded) {
    if (kvGet(STORAGE_KEYS.monthlyReports) === null) {
      entries.push([STORAGE_KEYS.monthlyReports, JSON.stringify(buildMonthlyReportSeed(today))]);
    }
    meta.monthlyReportsSeeded = true;
  }
  if (!meta.sitesInitialized) {
    const now = `${today}T00:00:00.000Z`; // avant toute création de l'utilisateur ce jour-là
    if (observationsChanged && observations) entries.push([STORAGE_KEYS.observations, JSON.stringify(observations)]);
    observationsChanged = false;
    const pending = new Map(entries);
    if (kvGet(STORAGE_KEYS.sites) === null) {
      entries.push([STORAGE_KEYS.sites, JSON.stringify(initialSiteDirectory(siteReferences(pending), now))]);
    }
    if (kvGet(STORAGE_KEYS.siteMembers) === null) {
      const raw = pending.get(STORAGE_KEYS.personnel);
      const people = raw ? (JSON.parse(raw) as unknown[]).map(sanitizePerson) : readList(STORAGE_KEYS.personnel, sanitizePerson);
      const available = new Set(people.filter((p) => p && !p.deletedAt).map((p) => p!.id));
      entries.push([STORAGE_KEYS.siteMembers, JSON.stringify(buildSiteMemberSeed(now, available))]);
    }
    if (kvGet(STORAGE_KEYS.siteRecipients) === null) {
      entries.push([STORAGE_KEYS.siteRecipients, JSON.stringify(buildSiteRecipientSeed(now))]);
    }
    meta.sitesInitialized = true;
  }
  meta.schemaVersion = Math.max(meta.schemaVersion, CURRENT_SCHEMA_VERSION);

  if (observationsChanged && observations) entries.push([STORAGE_KEYS.observations, JSON.stringify(observations)]);
  entries.push([STORAGE_KEYS.meta, JSON.stringify(meta)]);
  try {
    kvCommit(entries);
  } catch {
    // Stockage saturé : rien n'est écrit, l'initialisation sera retentée au prochain chargement.
    done = false;
  }
}

/** Permet de relancer l'initialisation (restauration de la démo, tests). */
export function resetBootstrap() {
  done = false;
}
