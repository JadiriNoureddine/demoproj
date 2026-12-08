/**
 * Accès clé/valeur au stockage local.
 *
 * - Utilise LocalStorage lorsqu'il est disponible.
 * - Sinon (navigation privée, stockage désactivé, tests, rendu serveur) : repli en mémoire,
 *   signalé par `isPersistent() === false`.
 * - `kvCommit` écrit plusieurs clés « tout ou rien » : en cas d'échec, les valeurs précédentes
 *   sont restaurées pour ne jamais laisser de données partiellement enregistrées.
 */

export class StorageWriteError extends Error {}

const memory = new Map<string, string>();
let available: boolean | null = null;

function detect(): boolean {
  if (available !== null) return available;
  try {
    if (typeof window === "undefined" || !window.localStorage) return (available = false);
    const probe = "__gmc_probe__";
    window.localStorage.setItem(probe, probe);
    window.localStorage.removeItem(probe);
    available = true;
  } catch {
    available = false;
  }
  return available;
}

export function isPersistent(): boolean {
  return detect();
}

export function kvGet(key: string): string | null {
  if (!detect()) return memory.get(key) ?? null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function rawSet(key: string, value: string | null) {
  if (!detect()) {
    if (value === null) memory.delete(key);
    else memory.set(key, value);
    return;
  }
  if (value === null) window.localStorage.removeItem(key);
  else window.localStorage.setItem(key, value);
}

function toError(error: unknown): StorageWriteError {
  const quota = error instanceof DOMException && error.name === "QuotaExceededError";
  return new StorageWriteError(
    quota
      ? "Espace de stockage local saturé : la modification n'a pas pu être enregistrée."
      : "Le stockage local du navigateur est indisponible : modification non enregistrée.",
  );
}

/** Écrit toutes les entrées, ou aucune. Une valeur `null` supprime la clé. */
export function kvCommit(entries: Array<[key: string, value: string | null]>) {
  const previous = entries.map(([key]) => [key, kvGet(key)] as const);
  const written: string[] = [];
  try {
    for (const [key, value] of entries) {
      rawSet(key, value);
      written.push(key);
    }
  } catch (error) {
    for (const [key, value] of previous) {
      if (!written.includes(key)) continue;
      try {
        rawSet(key, value);
      } catch {
        // Restauration « au mieux ».
      }
    }
    throw toError(error);
  }
}

export function kvSet(key: string, value: string | null) {
  kvCommit([[key, value]]);
}

/** Réservé aux tests : vide le stockage en mémoire et réévalue la disponibilité. */
export function resetKvForTests() {
  memory.clear();
  available = null;
}
