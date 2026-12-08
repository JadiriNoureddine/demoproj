/**
 * Stockage des photos et pièces jointes dans IndexedDB (les blobs sont trop volumineux
 * pour LocalStorage). Les enregistrements ne conservent que l'identifiant du fichier.
 * La base et le magasin sont inchangés depuis v1.0.0.
 */
import { IMAGE_ACCEPTED_TYPES, IMAGE_MAX_BYTES } from "@/data/config";
import { ATTACHMENT_ACCEPTED_TYPES, ATTACHMENT_MAX_BYTES } from "@/data/equipment-config";
import type { ImageRef } from "@/types/observation";
import { randomId } from "@/lib/utils";

const DB_NAME = "gmc-hse-demo";
const DB_VERSION = 1;
const STORE = "images";

interface StoredImageRecord {
  id: string;
  blob: Blob;
  name: string;
  type: string;
  createdAt: string;
}

export class ImageStorageError extends Error {}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.reject(new ImageStorageError("IndexedDB n'est pas disponible dans ce navigateur."));
  }
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: "id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        dbPromise = null;
        reject(new ImageStorageError("Impossible d'ouvrir la base d'images locale."));
      };
      request.onblocked = () => {
        dbPromise = null;
        reject(new ImageStorageError("La base d'images locale est bloquée par un autre onglet."));
      };
    });
  }
  return dbPromise;
}

function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = fn(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(request.result);
        tx.onerror = () => reject(new ImageStorageError(tx.error?.message ?? "Erreur IndexedDB."));
        tx.onabort = () =>
          reject(
            new ImageStorageError(
              tx.error?.name === "QuotaExceededError"
                ? "Espace de stockage du navigateur insuffisant pour enregistrer la photo."
                : "L'enregistrement de la photo a été interrompu.",
            ),
          );
      }),
  );
}

export function isDemoImage(ref: ImageRef): boolean {
  return ref.startsWith("demo:");
}

export function demoImageUrl(ref: ImageRef): string {
  return `/demo/${ref.slice("demo:".length)}.svg`;
}

/** Vérifie le format et la taille. Retourne un message d'erreur ou null. */
export function validateImageFile(file: File): string | null {
  if (!(IMAGE_ACCEPTED_TYPES as readonly string[]).includes(file.type)) {
    return "Format non accepté. Utilisez une image JPEG, PNG ou WebP.";
  }
  if (file.size > IMAGE_MAX_BYTES) {
    return `Image trop volumineuse (${(file.size / 1024 / 1024).toFixed(1)} Mo). La taille maximale est de 8 Mo.`;
  }
  if (file.size === 0) {
    return "Le fichier sélectionné est vide.";
  }
  return null;
}

/** Pièce jointe d'un document : PDF ou image, 8 Mo maximum. */
export function validateAttachmentFile(file: File): string | null {
  if (!(ATTACHMENT_ACCEPTED_TYPES as readonly string[]).includes(file.type)) {
    return "Format non accepté. Utilisez un PDF ou une image JPEG, PNG ou WebP.";
  }
  if (file.size > ATTACHMENT_MAX_BYTES) {
    return `Fichier trop volumineux (${(file.size / 1024 / 1024).toFixed(1)} Mo). La taille maximale est de 8 Mo.`;
  }
  if (file.size === 0) return "Le fichier sélectionné est vide.";
  return null;
}

export async function saveFile(file: File, prefix = "file"): Promise<string> {
  const id = `${prefix}-${randomId()}`;
  const record: StoredImageRecord = {
    id,
    blob: file,
    name: file.name,
    type: file.type,
    createdAt: new Date().toISOString(),
  };
  await run("readwrite", (store) => store.put(record));
  return id;
}

export async function getStoredFile(id: string): Promise<{ blob: Blob; name: string; type: string } | null> {
  const record = await run<StoredImageRecord | undefined>("readonly", (store) => store.get(id));
  return record ? { blob: record.blob, name: record.name, type: record.type } : null;
}

export async function saveImage(file: File): Promise<ImageRef> {
  const id = `img-${randomId()}`;
  const record: StoredImageRecord = {
    id,
    blob: file,
    name: file.name,
    type: file.type,
    createdAt: new Date().toISOString(),
  };
  await run("readwrite", (store) => store.put(record));
  return id;
}

export async function getImage(id: ImageRef): Promise<Blob | null> {
  const record = await run<StoredImageRecord | undefined>("readonly", (store) => store.get(id));
  return record?.blob ?? null;
}

export async function deleteImage(id: ImageRef | null | undefined): Promise<void> {
  if (!id || isDemoImage(id)) return;
  try {
    await run("readwrite", (store) => store.delete(id));
  } catch {
    // Suppression « au mieux » : une image orpheline n'empêche pas le fonctionnement.
  }
}

/** Résout une référence d'image en URL affichable (à révoquer si `revoke` est vrai). */
export async function resolveImageUrl(ref: ImageRef): Promise<{ url: string; revoke: boolean } | null> {
  if (isDemoImage(ref)) return { url: demoImageUrl(ref), revoke: false };
  const blob = await getImage(ref);
  if (!blob) return null;
  return { url: URL.createObjectURL(blob), revoke: true };
}

const DEMO_EXTENSIONS: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

/**
 * Contenu d'un justificatif : blob IndexedDB, ou fichier fictif de démonstration
 * (`demo:nom` → `/demo/nom.pdf`). `null` si le fichier est introuvable.
 */
export async function getAttachmentBlob(id: string, mimeType: string): Promise<Blob | null> {
  if (isDemoImage(id)) {
    const ext = DEMO_EXTENSIONS[mimeType] ?? "svg";
    // `demo:nom#suffixe` : le suffixe rend l'identifiant unique, le fichier fictif est partagé.
    const name = id.slice("demo:".length).split("#")[0];
    const response = await fetch(`/demo/${name}.${ext}`);
    return response.ok ? await response.blob() : null;
  }
  const file = await getStoredFile(id);
  return file?.blob ?? null;
}

/** Vérifie la présence d'un fichier sans le charger (pour signaler un justificatif introuvable). */
export async function fileExists(id: string): Promise<boolean> {
  if (isDemoImage(id)) return true;
  const count = await run<number>("readonly", (store) => store.count(id));
  return count > 0;
}
