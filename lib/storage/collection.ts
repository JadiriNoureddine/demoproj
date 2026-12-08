/**
 * Collection persistée (tableau JSON dans une clé LocalStorage), exposée à React via
 * `useSyncExternalStore`.
 *
 * Le rendu serveur et l'hydratation utilisent un instantané « non prêt » constant :
 * les données locales ne sont lues que dans le navigateur (aucune erreur d'hydratation).
 */
import { ALL_STORAGE_KEYS } from "@/lib/storage/keys";
import { isPersistent, kvCommit, kvGet } from "@/lib/storage/kv";

export interface CollectionSnapshot<T> {
  ready: boolean;
  items: T[];
  /** Faux si le stockage local est indisponible (données conservées en mémoire seulement). */
  persistent: boolean;
}

export interface Collection<T> {
  readonly key: string;
  getSnapshot: () => CollectionSnapshot<T>;
  getServerSnapshot: () => CollectionSnapshot<T>;
  subscribe: (listener: () => void) => () => void;
  /** Liste courante (lecture synchrone, côté client). */
  items: () => T[];
  serialize: (items: T[]) => string;
  /** Met à jour le cache après une écriture réussie. */
  accept: (items: T[]) => void;
  invalidate: () => void;
}

type Bootstrap = () => void;

let bootstrap: Bootstrap = () => {};
const registry: Collection<unknown>[] = [];

/** Fonction d'initialisation (graines, migrations) exécutée avant la première lecture. */
export function setBootstrap(fn: Bootstrap) {
  bootstrap = fn;
}

export function parseList<T>(raw: string | null, sanitize: (value: unknown) => T | null): T[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(sanitize).filter((v): v is T => v !== null) : [];
  } catch {
    return [];
  }
}

export function createCollection<T>(key: string, sanitize: (value: unknown) => T | null): Collection<T> {
  const serverSnapshot: CollectionSnapshot<T> = { ready: false, items: [], persistent: true };
  let snapshot: CollectionSnapshot<T> | null = null;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());

  const getSnapshot = () => {
    if (snapshot === null) {
      bootstrap();
      snapshot = { ready: true, items: parseList(kvGet(key), sanitize), persistent: isPersistent() };
    }
    return snapshot;
  };

  const collection: Collection<T> = {
    key,
    getSnapshot,
    getServerSnapshot: () => serverSnapshot,
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1 && typeof window !== "undefined") window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && typeof window !== "undefined") window.removeEventListener("storage", onStorage);
      };
    },
    items: () => getSnapshot().items,
    serialize: (items) => JSON.stringify(items),
    accept(items) {
      snapshot = { ready: true, items, persistent: isPersistent() };
      emit();
    },
    invalidate() {
      snapshot = null;
      emit();
    },
  };
  registry.push(collection as Collection<unknown>);
  return collection;
}

/** Synchronisation entre onglets : une modification ailleurs recharge toutes les collections. */
function onStorage(event: StorageEvent) {
  if (event.key === null || ALL_STORAGE_KEYS.includes(event.key)) invalidateAll();
}

export function invalidateAll() {
  registry.forEach((c) => c.invalidate());
}

export interface Change {
  collection: Collection<unknown>;
  items: unknown[];
}

/** Prépare une modification typée d'une collection. */
export function change<T>(collection: Collection<T>, items: T[]): Change {
  return { collection: collection as unknown as Collection<unknown>, items };
}

/**
 * Enregistre plusieurs collections de façon atomique (tout ou rien),
 * puis met à jour les caches et notifie les composants.
 */
export function commit(changes: Change[]) {
  kvCommit(changes.map(({ collection, items }) => [collection.key, collection.serialize(items)]));
  changes.forEach(({ collection, items }) => collection.accept(items));
}
