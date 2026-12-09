/**
 * Instantanés de rapports : copie profonde du document généré et copies des photos.
 *
 * Le document généré ne contient déjà que des valeurs figées ; seules les références d'images
 * pointent encore vers les fichiers des observations. À l'enregistrement, chaque photo est
 * recopiée dans le magasin `images` de l'historique (éventuellement réduite) et la référence
 * est remplacée par `report:<id>`. Supprimer ou remplacer ensuite la photo d'une observation
 * ne modifie donc pas le rapport enregistré. Les illustrations de démonstration (`demo:…`) sont
 * des fichiers statiques de l'application et sont conservées telles quelles.
 */
import { REPORT_IMAGE_PREFIX, type ReportImageRecord } from "@/lib/reports/report-store";
import { randomId } from "@/lib/utils";
import { REPORT_SNAPSHOT_SCHEMA_VERSION, type ReportDocument, type ReportSnapshot } from "@/types/report";

/** Lecture d'une photo source (IndexedDB de l'application). */
export type ImageReader = (ref: string) => Promise<Blob | null>;
/** Réduction facultative d'une image avant copie. */
export type ImageShrinker = (blob: Blob) => Promise<Blob>;

const identity: ImageShrinker = async (b) => b;

export interface PreparedSnapshot {
  snapshot: ReportSnapshot;
  images: ReportImageRecord[];
  /** Photos introuvables au moment de l'enregistrement (affichées « Photo non disponible »). */
  missingPhotos: number;
}

export function isReportImageRef(ref: string): boolean {
  return ref.startsWith(REPORT_IMAGE_PREFIX);
}

export async function prepareSnapshot(
  doc: ReportDocument,
  savedAt: string,
  readImage: ImageReader,
  shrink: ImageShrinker = identity,
): Promise<PreparedSnapshot> {
  // Copie profonde : l'instantané ne partage aucun objet avec l'aperçu.
  const copy = JSON.parse(JSON.stringify(doc)) as ReportDocument;
  const images: ReportImageRecord[] = [];
  let missingPhotos = 0;

  const copyRef = async (ref: string | null): Promise<string | null> => {
    if (!ref) return null;
    if (ref.startsWith("demo:") || isReportImageRef(ref)) return ref;
    let blob: Blob | null = null;
    try {
      blob = await readImage(ref);
    } catch {
      blob = null;
    }
    if (!blob) {
      missingPhotos += 1;
      return null;
    }
    let stored = blob;
    try {
      stored = await shrink(blob);
    } catch {
      stored = blob;
    }
    const id = `rimg-${randomId()}`;
    images.push({ id, snapshotId: copy.id, blob: stored, type: stored.type || blob.type });
    return `${REPORT_IMAGE_PREFIX}${id}`;
  };

  for (const p of copy.photos) {
    p.before = await copyRef(p.before);
    p.after = await copyRef(p.after);
  }

  const snapshot: ReportSnapshot = {
    ...copy,
    schemaVersion: REPORT_SNAPSHOT_SCHEMA_VERSION,
    savedAt,
    imageIds: images.map((i) => i.id),
  };
  return { snapshot, images, missingPhotos };
}

/**
 * Réduit une photo volumineuse (navigateur uniquement) : 1 600 px au plus, JPEG. En cas
 * d'échec ou hors navigateur, l'image d'origine est conservée.
 */
export async function shrinkImage(blob: Blob, maxSide = 1600, minBytes = 400_000): Promise<Blob> {
  if (blob.size < minBytes || typeof createImageBitmap !== "function" || typeof document === "undefined") return blob;
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && blob.type === "image/jpeg") {
    bitmap.close();
    return blob;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return blob;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  return out && out.size < blob.size ? out : blob;
}
