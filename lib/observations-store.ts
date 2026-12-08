/**
 * Magasin des observations, persisté dans LocalStorage.
 *
 * Exposé via `useSyncExternalStore` : le rendu serveur et la première hydratation
 * utilisent un instantané « non prêt » identique, ce qui évite toute erreur
 * d'hydratation ; les données locales sont lues uniquement dans le navigateur.
 */
import {
  CATEGORIES,
  DOMAINS,
  PRIORITIES,
  SITES,
  SITUATIONS,
  STATUSES,
} from "@/data/config";
import { buildSeedObservations } from "@/data/seed";
import { isIsoDate } from "@/lib/dates";
import type { AnomalyObservation, Observation } from "@/types/observation";

const STORAGE_KEY = "gmc-hse-demo:observations:v1";

export class ObservationStorageError extends Error {}

export interface ObservationsSnapshot {
  ready: boolean;
  observations: Observation[];
  /** Faux si LocalStorage est indisponible : les données ne survivront pas au rechargement. */
  persistent: boolean;
}

const SERVER_SNAPSHOT: ObservationsSnapshot = { ready: false, observations: [], persistent: true };

let snapshot: ObservationsSnapshot | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function includes<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (list as readonly string[]).includes(value);
}

/** Validation défensive des données relues (LocalStorage peut avoir été modifié à la main). */
function sanitize(raw: unknown): Observation | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  if (typeof o.id !== "string" || !o.id) return null;
  if (!includes(DOMAINS, o.domain) || !includes(SITES, o.site) || !includes(CATEGORIES, o.category)) {
    return null;
  }
  if (!isIsoDate(o.date)) return null;
  const base = {
    id: o.id,
    domain: o.domain,
    site: o.site,
    zone: str(o.zone),
    category: o.category,
    description: str(o.description),
    reporterName: str(o.reporterName),
    reporterCompany: str(o.reporterCompany),
    date: o.date,
    photoId: typeof o.photoId === "string" ? o.photoId : null,
    createdAt: str(o.createdAt),
    updatedAt: str(o.updatedAt),
  };
  if (o.type === "bonne_pratique") return { ...base, type: "bonne_pratique" };
  if (o.type !== "anomalie") return null;
  const c = o.correction as Record<string, unknown> | null | undefined;
  const anomaly: AnomalyObservation = {
    ...base,
    type: "anomalie",
    status: includes(STATUSES, o.status) ? o.status : "À traiter",
    situation: includes(SITUATIONS, o.situation) ? o.situation : "Situation dangereuse",
    concernedCompany: str(o.concernedCompany),
    priority: includes(PRIORITIES, o.priority) ? o.priority : "Modérée",
    responsible: str(o.responsible),
    dueDate: isIsoDate(o.dueDate) ? o.dueDate : null,
    closedAt: isIsoDate(o.closedAt) ? o.closedAt : null,
    correction:
      c && typeof c === "object" && typeof c.description === "string"
        ? {
            description: c.description,
            photoId: typeof c.photoId === "string" ? c.photoId : null,
            recordedAt: isIsoDate(c.recordedAt) ? c.recordedAt : base.date,
          }
        : null,
  };
  return anomaly;
}

function storageAvailable(): boolean {
  try {
    const probe = "__gmc_probe__";
    window.localStorage.setItem(probe, probe);
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

function load(): ObservationsSnapshot {
  if (!storageAvailable()) {
    return { ready: true, observations: buildSeedObservations(), persistent: false };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      const seed = buildSeedObservations();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return { ready: true, observations: seed, persistent: true };
    }
    const parsed: unknown = JSON.parse(raw);
    const list = Array.isArray(parsed)
      ? parsed.map(sanitize).filter((o): o is Observation => o !== null)
      : [];
    return { ready: true, observations: list, persistent: true };
  } catch {
    // Données illisibles : on repart des données de démonstration sans écraser l'existant.
    return { ready: true, observations: buildSeedObservations(), persistent: true };
  }
}

function persist(observations: Observation[]) {
  const current = getSnapshot();
  if (current.persistent) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(observations));
    } catch (error) {
      const quota = error instanceof DOMException && error.name === "QuotaExceededError";
      throw new ObservationStorageError(
        quota
          ? "Espace de stockage local saturé : l'observation n'a pas pu être enregistrée."
          : "Le stockage local du navigateur est indisponible : modification non enregistrée.",
      );
    }
  }
  snapshot = { ...current, observations };
  emit();
}

export function getSnapshot(): ObservationsSnapshot {
  if (snapshot === null) snapshot = load();
  return snapshot;
}

export function getServerSnapshot(): ObservationsSnapshot {
  return SERVER_SNAPSHOT;
}

function onStorage(event: StorageEvent) {
  if (event.key === STORAGE_KEY || event.key === null) {
    snapshot = load();
    emit();
  }
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

/** Prochaine référence disponible pour l'année donnée, ex. « OBS-2026-0016 ». */
export function nextObservationId(year: number): string {
  const prefix = `OBS-${year}-`;
  const max = getSnapshot().observations.reduce((acc, o) => {
    if (!o.id.startsWith(prefix)) return acc;
    const n = Number.parseInt(o.id.slice(prefix.length), 10);
    return Number.isFinite(n) && n > acc ? n : acc;
  }, 0);
  return `${prefix}${String(max + 1).padStart(4, "0")}`;
}

export function createObservation(observation: Observation) {
  persist([observation, ...getSnapshot().observations]);
}

export function updateObservation(observation: Observation) {
  const list = getSnapshot().observations;
  if (!list.some((o) => o.id === observation.id)) {
    throw new ObservationStorageError("Observation introuvable : elle a peut-être été supprimée.");
  }
  persist(list.map((o) => (o.id === observation.id ? observation : o)));
}

export function deleteObservation(id: string) {
  persist(getSnapshot().observations.filter((o) => o.id !== id));
}

/** Restaure le jeu de données de démonstration initial. */
export function resetDemoData(): Observation[] {
  const previous = getSnapshot().observations;
  persist(buildSeedObservations());
  return previous;
}
