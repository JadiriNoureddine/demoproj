"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Eye, FileImage, FileText, FileWarning, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Dialog, DialogBody, DialogContent } from "@/components/ui/dialog";
import { JUSTIFICATIF_ACCEPTED_TYPES } from "@/data/personnel-config";
import { fileExists, getAttachmentBlob, validateAttachmentFile } from "@/lib/image-db";
import { cn } from "@/lib/utils";
import type { Attachment } from "@/types/personnel";

/** Justificatif affiché : déjà enregistré, ou sélectionné et pas encore enregistré. */
export type AttachmentItem = { kind: "stored"; attachment: Attachment } | { kind: "new"; key: string; file: File };

const TYPE_LABELS: Record<string, string> = {
  "application/pdf": "PDF",
  "image/jpeg": "JPEG",
  "image/png": "PNG",
  "image/webp": "WebP",
};

export function fileTypeLabel(mimeType: string): string {
  return TYPE_LABELS[mimeType] ?? (mimeType || "Type inconnu");
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  return `${(bytes / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;
}

function describe(item: AttachmentItem) {
  return item.kind === "stored"
    ? { id: item.attachment.id, name: item.attachment.fileName, type: item.attachment.mimeType, size: item.attachment.size }
    : { id: item.key, name: item.file.name, type: item.file.type, size: item.file.size };
}

async function loadBlob(item: AttachmentItem): Promise<Blob | null> {
  if (item.kind === "new") return item.file;
  return getAttachmentBlob(item.attachment.id, item.attachment.mimeType);
}

/** Télécharge le fichier ; l'URL temporaire est révoquée aussitôt le téléchargement lancé. */
async function download(item: AttachmentItem) {
  try {
    const blob = await loadBlob(item);
    if (!blob) {
      toast.error("Fichier introuvable dans le stockage local.");
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = describe(item).name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    toast.error("Téléchargement impossible", { description: error instanceof Error ? error.message : undefined });
  }
}

/** Vérifie que les fichiers enregistrés sont toujours présents dans IndexedDB. */
function useMissingFiles(ids: string[]): Set<string> {
  const [missing, setMissing] = useState<Set<string>>(new Set());
  const key = ids.join("|");
  useEffect(() => {
    let cancelled = false;
    const list = key ? key.split("|") : [];
    Promise.all(list.map((id) => fileExists(id).then((ok) => (ok ? null : id)).catch(() => null))).then((result) => {
      if (!cancelled) setMissing(new Set(result.filter((id): id is string => id !== null)));
    });
    return () => {
      cancelled = true;
    };
  }, [key]);
  return missing;
}

/**
 * Liste des justificatifs d'une rubrique : ajout (plusieurs fichiers), aperçu, téléchargement
 * et retrait avec confirmation. Les modifications ne sont enregistrées qu'avec la rubrique.
 */
export function AttachmentManager({
  items,
  onAdd,
  onRemove,
  error,
  onError,
}: {
  items: AttachmentItem[];
  onAdd: (files: File[]) => void;
  onRemove: (item: AttachmentItem) => void;
  error?: string;
  onError: (message: string | undefined) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<AttachmentItem | null>(null);
  const [removing, setRemoving] = useState<AttachmentItem | null>(null);
  const missing = useMissingFiles(items.flatMap((i) => (i.kind === "stored" ? [i.attachment.id] : [])));

  function pick(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    const accepted: File[] = [];
    const rejected: string[] = [];
    for (const file of files) {
      const message = validateAttachmentFile(file);
      if (message) rejected.push(`${file.name} : ${message}`);
      else accepted.push(file);
    }
    onError(rejected.length ? rejected.join(" ") : undefined);
    if (accepted.length) onAdd(accepted);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink-soft">
          Justificatifs <span className="font-normal text-ink-muted">({items.length})</span>
        </p>
        <input
          ref={inputRef}
          id="training-files"
          type="file"
          multiple
          accept={JUSTIFICATIF_ACCEPTED_TYPES.join(",")}
          className="sr-only"
          tabIndex={-1}
          onChange={pick}
          aria-label="Ajouter des justificatifs"
        />
        <Button size="sm" variant="secondary" onClick={() => inputRef.current?.click()}>
          <Plus /> Ajouter des documents
        </Button>
      </div>
      <p className="mt-1 text-xs text-ink-muted">PDF, JPEG, PNG ou WebP · 8 Mo maximum par fichier · plusieurs fichiers possibles</p>
      {error ? (
        <p role="alert" className="mt-2 text-xs font-medium text-danger">
          {error}
        </p>
      ) : null}

      {items.length ? (
        <ul className="mt-3 divide-y divide-line-soft rounded-lg border border-line" aria-label="Justificatifs">
          {items.map((item) => {
            const d = describe(item);
            const lost = item.kind === "stored" && missing.has(item.attachment.id);
            const Icon = lost ? FileWarning : d.type === "application/pdf" ? FileText : FileImage;
            return (
              <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5" data-attachment={d.name}>
                <Icon className={cn("size-5 shrink-0", lost ? "text-danger" : d.type === "application/pdf" ? "text-[#b23c47]" : "text-brand-teal")} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium" title={d.name}>
                    {d.name}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {fileTypeLabel(d.type)} · {formatFileSize(d.size)}
                    {item.kind === "new" ? <span className="ml-1.5 font-semibold text-warning">· non enregistré</span> : null}
                    {lost ? <span className="ml-1.5 font-semibold text-danger">· fichier introuvable dans ce navigateur</span> : null}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="secondary" onClick={() => setPreview(item)} disabled={lost} aria-label={`Aperçu de ${d.name}`}>
                    <Eye /> Aperçu
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => download(item)} disabled={lost} aria-label={`Télécharger ${d.name}`}>
                    <Download /> Télécharger
                  </Button>
                  <Button size="sm" variant="destructive-outline" onClick={() => setRemoving(item)} aria-label={`Retirer ${d.name}`}>
                    <Trash2 /> Retirer
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-3 rounded-lg border border-dashed border-line px-4 py-4 text-center text-sm text-ink-muted">Aucun justificatif</p>
      )}

      <AttachmentPreviewDialog item={preview} onOpenChange={(open) => !open && setPreview(null)} />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Retirer ce justificatif ?"
        description={
          removing ? (
            <>
              <strong>{describe(removing).name}</strong> sera retiré de la rubrique lorsque vous cliquerez sur « Enregistrer ».
              Cliquez sur « Annuler » dans la rubrique pour conserver le fichier.
            </>
          ) : null
        }
        confirmLabel="Retirer"
        onConfirm={() => {
          if (removing) onRemove(removing);
        }}
      />
    </div>
  );
}

type PreviewState = { status: "loading" } | { status: "ready"; url: string; type: string } | { status: "missing" };

/** Aperçu d'un PDF ou d'une image. L'URL temporaire est révoquée à la fermeture. */
function AttachmentPreviewDialog({ item, onOpenChange }: { item: AttachmentItem | null; onOpenChange: (open: boolean) => void }) {
  const d = item ? describe(item) : null;
  return (
    <Dialog open={!!item} onOpenChange={onOpenChange}>
      {item && d ? (
        <DialogContent size="xl" title={d.name} description={`${fileTypeLabel(d.type)} · ${formatFileSize(d.size)}`}>
          <DialogBody className="bg-surface-subtle">
            <PreviewContent key={d.id} item={item} />
          </DialogBody>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

function PreviewContent({ item }: { item: AttachmentItem }) {
  const [state, setState] = useState<PreviewState>({ status: "loading" });
  useEffect(() => {
    let cancelled = false;
    let url: string | null = null;
    loadBlob(item)
      .then((blob) => {
        if (cancelled) return;
        if (!blob) return setState({ status: "missing" });
        url = URL.createObjectURL(blob);
        setState({ status: "ready", url, type: describe(item).type || blob.type });
      })
      .catch(() => !cancelled && setState({ status: "missing" }));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [item]);

  if (state.status === "loading") {
    return (
      <div className="flex h-64 items-center justify-center text-ink-muted">
        <LoaderCircle className="size-6 animate-spin" />
        <span className="sr-only">Chargement de l&apos;aperçu</span>
      </div>
    );
  }
  if (state.status === "missing") {
    return (
      <p role="alert" className="flex items-center gap-2 rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger">
        <FileWarning className="size-4" /> Fichier introuvable dans le stockage local de ce navigateur.
      </p>
    );
  }
  if (state.type === "application/pdf") {
    return (
      <object data={state.url} type="application/pdf" className="h-[65dvh] w-full rounded-lg border border-line bg-white" aria-label="Aperçu du PDF">
        <p className="p-4 text-sm text-ink-muted">
          L&apos;aperçu PDF n&apos;est pas disponible dans ce navigateur. Utilisez « Télécharger ».
        </p>
      </object>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- blob local, non optimisable par next/image
    <img src={state.url} alt="Aperçu du justificatif" className="mx-auto max-h-[65dvh] rounded-lg border border-line bg-white object-contain" />
  );
}
