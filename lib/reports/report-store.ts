/**
 * Historique des rapports (v1.5.0) : instantanés et copies d'images dans IndexedDB.
 *
 * Base dédiée `gmc-hse-reports` (magasins `snapshots` et `images`) : la base existante
 * `gmc-hse-demo` (photos et justificatifs) n'est ni modifiée ni mise à niveau. Un instantané et
 * ses images sont écrits dans une seule transaction (tout ou rien) ; supprimer un rapport ne
 * supprime que ses propres données, jamais les enregistrements sources.
 */
import {
  REPORT_SECTIONS,
  REPORT_SNAPSHOT_SCHEMA_VERSION,
  REPORT_TABLE_IDS,
  REPORT_TYPES,
  type ReportSnapshot,
} from "@/types/report";

export const REPORT_DB_NAME = "gmc-hse-reports";
const DB_VERSION = 1;
const SNAPSHOTS = "snapshots";
const IMAGES = "images";

/** Préfixe des images détenues par un rapport enregistré. */
export const REPORT_IMAGE_PREFIX = "report:";

export class ReportStorageError extends Error {}

export interface ReportImageRecord {
  id: string;
  snapshotId: string;
  blob: Blob;
  type: string;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new ReportStorageError("IndexedDB n'est pas disponible : l'historique des rapports ne peut pas être enregistré dans ce navigateur."));
  }
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(REPORT_DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(SNAPSHOTS)) db.createObjectStore(SNAPSHOTS, { keyPath: "id" });
        if (!db.objectStoreNames.contains(IMAGES)) db.createObjectStore(IMAGES, { keyPath: "id" });
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      request.onerror = () => {
        dbPromise = null;
        reject(new ReportStorageError("Impossible d'ouvrir l'historique local des rapports."));
      };
      request.onblocked = () => {
        dbPromise = null;
        reject(new ReportStorageError("L'historique des rapports est bloqué par un autre onglet."));
      };
    });
  }
  return dbPromise;
}

function txError(tx: IDBTransaction, fallback: string): ReportStorageError {
  const name = tx.error?.name;
  if (name === "QuotaExceededError") {
    return new ReportStorageError("Espace de stockage du navigateur insuffisant : le rapport n'a pas été enregistré. Supprimez d'anciens rapports ou retirez les photos.");
  }
  return new ReportStorageError(fallback);
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Contrôle de forme d'un instantané relu (un enregistrement invalide est ignoré, jamais réécrit). */
export function sanitizeSnapshot(raw: unknown): ReportSnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Partial<ReportSnapshot>;
  const str = (v: unknown) => typeof v === "string" && v.length > 0;
  if (!str(s.id) || !str(s.reference) || !str(s.title) || !str(s.generatedAt) || !str(s.savedAt)) return null;
  if (s.schemaVersion !== REPORT_SNAPSHOT_SCHEMA_VERSION) return null;
  const c = s.configuration;
  if (!c || typeof c !== "object" || !(REPORT_TYPES as readonly string[]).includes(c.reportType)) return null;
  if (!str(c.startDate) || !str(c.endDate) || !Array.isArray(c.selectedSections)) return null;
  if (!c.selectedSections.every((x) => (REPORT_SECTIONS as readonly string[]).includes(x))) return null;
  if (!Array.isArray(s.sections) || !Array.isArray(s.tables) || !Array.isArray(s.photos) || !Array.isArray(s.executiveSummary)) return null;
  for (const t of s.tables) {
    if (!t || !(REPORT_TABLE_IDS as readonly string[]).includes(t.id) || !Array.isArray(t.columns) || !Array.isArray(t.rows)) return null;
    if (!t.rows.every((r) => Array.isArray(r) && r.length === t.columns.length)) return null;
  }
  return { ...(s as ReportSnapshot), imageIds: Array.isArray(s.imageIds) ? s.imageIds.filter((x): x is string => typeof x === "string") : [] };
}

export interface SnapshotList {
  snapshots: ReportSnapshot[];
  /** Enregistrements illisibles ignorés. */
  invalid: number;
}

export async function listSnapshots(): Promise<SnapshotList> {
  const db = await openDb();
  const tx = db.transaction(SNAPSHOTS, "readonly");
  const raw = await requestResult<unknown[]>(tx.objectStore(SNAPSHOTS).getAll());
  const snapshots: ReportSnapshot[] = [];
  let invalid = 0;
  for (const r of raw) {
    const s = sanitizeSnapshot(r);
    if (s) snapshots.push(s);
    else invalid += 1;
  }
  snapshots.sort((a, b) => b.savedAt.localeCompare(a.savedAt) || b.reference.localeCompare(a.reference));
  return { snapshots, invalid };
}

/**
 * Enregistre un instantané et ses images en une transaction. « duplicate » si un rapport de
 * même identifiant ou de même référence existe déjà (aucune écriture).
 */
export async function saveSnapshot(snapshot: ReportSnapshot, images: ReportImageRecord[]): Promise<"saved" | "duplicate"> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    let tx: IDBTransaction;
    try {
      tx = db.transaction([SNAPSHOTS, IMAGES], "readwrite");
    } catch {
      reject(new ReportStorageError("Impossible d'enregistrer le rapport."));
      return;
    }
    let outcome: "saved" | "duplicate" = "saved";
    const store = tx.objectStore(SNAPSHOTS);
    const all = store.getAll();
    all.onsuccess = () => {
      const existing = (all.result as Array<{ id?: unknown; reference?: unknown }>) ?? [];
      if (existing.some((r) => r.id === snapshot.id || r.reference === snapshot.reference)) {
        outcome = "duplicate";
        return;
      }
      try {
        store.add(snapshot);
        const imageStore = tx.objectStore(IMAGES);
        for (const img of images) imageStore.add(img);
      } catch {
        tx.abort();
      }
    };
    tx.oncomplete = () => resolve(outcome);
    tx.onabort = () => reject(txError(tx, "L'enregistrement du rapport a échoué : rien n'a été enregistré."));
  });
}

/** Supprime un rapport et ses propres copies d'images (aucune donnée source n'est touchée). */
export async function deleteSnapshot(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([SNAPSHOTS, IMAGES], "readwrite");
    const store = tx.objectStore(SNAPSHOTS);
    const get = store.get(id);
    get.onsuccess = () => {
      const s = get.result as Partial<ReportSnapshot> | undefined;
      store.delete(id);
      const imageStore = tx.objectStore(IMAGES);
      for (const imageId of Array.isArray(s?.imageIds) ? s.imageIds : []) imageStore.delete(imageId);
    };
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(txError(tx, "La suppression du rapport a échoué."));
  });
}

export async function getReportImage(id: string): Promise<Blob | null> {
  const db = await openDb();
  const tx = db.transaction(IMAGES, "readonly");
  const record = await requestResult<ReportImageRecord | undefined>(tx.objectStore(IMAGES).get(id));
  return record?.blob ?? null;
}

/** Réservé aux tests : ferme la connexion pour repartir d'une base neuve. */
export function resetReportDbForTests() {
  dbPromise = null;
}
