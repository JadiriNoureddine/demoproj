/**
 * Initialisation et migrations des données locales, exécutées une seule fois
 * avant la première lecture (côté client).
 *
 * - v1.0.0 : graine des observations si la clé est absente (comportement inchangé).
 * - v1.1.0 : graine du module Équipements (matériels, documents, une inspection) et
 *   ajout des 2 observations liées à cette inspection, sans modifier les observations
 *   existantes. Un indicateur dans `meta` garantit que cela n'a lieu qu'une fois.
 *
 * Rien n'est jamais effacé : une donnée illisible est laissée intacte.
 */
import { buildEquipmentSeed } from "@/data/equipment-seed";
import { buildSeedObservations } from "@/data/seed";
import { todayIso } from "@/lib/dates";
import { STORAGE_KEYS } from "@/lib/storage/keys";
import { kvCommit, kvGet } from "@/lib/storage/kv";
import { sanitizeObservation } from "@/lib/storage/sanitize";
import type { Observation } from "@/types/observation";

export const CURRENT_SCHEMA_VERSION = 2;

interface Meta {
  schemaVersion: number;
  equipmentSeeded: boolean;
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
      };
    }
  } catch {
    // Méta illisible : considérée comme absente.
  }
  return { schemaVersion: 1, equipmentSeeded: false };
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
    }
    meta.equipmentSeeded = true;
  }
  meta.schemaVersion = CURRENT_SCHEMA_VERSION;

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
