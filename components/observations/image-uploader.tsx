"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Camera, ImagePlus, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StoredImage } from "@/components/observations/stored-image";
import { IMAGE_ACCEPTED_TYPES } from "@/data/config";
import { validateImageFile } from "@/lib/image-db";
import { cn } from "@/lib/utils";
import type { ImageValue } from "@/types/observation";

export const NO_IMAGE: ImageValue = { kind: "none" };

const ACCEPT = IMAGE_ACCEPTED_TYPES.join(",");

/**
 * Sélection d'une photo : appareil photo (mobile) ou galerie.
 * Contrôle le format (JPEG, PNG, WebP) et la taille (8 Mo), puis affiche un aperçu.
 */
export function ImageUploader({
  id,
  value,
  onChange,
  invalid,
  label,
}: {
  id?: string;
  value: ImageValue;
  onChange: (value: ImageValue) => void;
  invalid?: boolean;
  label: string;
}) {
  const generatedId = useId();
  const baseId = id ?? generatedId;
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  // Libère l'URL d'aperçu lorsqu'elle est remplacée ou au démontage.
  const previewUrl = value.kind === "new" ? value.previewUrl : null;
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function handleFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const message = validateImageFile(file);
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    onChange({ kind: "new", file, previewUrl: URL.createObjectURL(file) });
  }

  const hasImage = value.kind !== "none";

  return (
    <div>
      <input
        ref={cameraRef}
        id={`${baseId}-camera`}
        type="file"
        accept={ACCEPT}
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        onChange={handleFiles}
      />
      <input
        ref={galleryRef}
        id={baseId}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        tabIndex={-1}
        onChange={handleFiles}
        aria-invalid={invalid || !!error || undefined}
      />

      <div
        className={cn(
          "overflow-hidden rounded-lg border border-dashed bg-[#edf3f4]",
          invalid || error ? "border-danger" : "border-line",
        )}
      >
        {hasImage ? (
          <div className="relative">
            <div className="aspect-[16/9] max-h-72 w-full bg-surface-muted">
              {value.kind === "new" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={value.previewUrl} alt={`Aperçu : ${label}`} className="h-full w-full object-contain" />
              ) : (
                <StoredImage imageRef={value.ref} alt={label} className="object-contain" />
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-white px-3 py-2">
              <p className="min-w-0 truncate text-xs text-ink-muted">
                {value.kind === "new"
                  ? `${value.file.name} · ${(value.file.size / 1024 / 1024).toFixed(2)} Mo`
                  : "Photo enregistrée"}
              </p>
              <div className="flex gap-1.5">
                <Button size="sm" variant="secondary" onClick={() => galleryRef.current?.click()}>
                  <RefreshCw /> Remplacer
                </Button>
                <Button
                  size="sm"
                  variant="destructive-outline"
                  onClick={() => {
                    setError(null);
                    onChange(NO_IMAGE);
                  }}
                >
                  <Trash2 /> Retirer
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 px-4 py-7 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-white text-brand-teal shadow-card">
              <Camera className="size-5" />
            </span>
            <p className="text-sm text-ink-muted">Prenez une photo sur le terrain ou choisissez une image existante.</p>
            <div className="flex w-full flex-col justify-center gap-2 sm:w-auto sm:flex-row">
              <Button variant="default" onClick={() => cameraRef.current?.click()} aria-describedby={`${baseId}-hint`}>
                <Camera /> Prendre une photo
              </Button>
              <Button variant="secondary" onClick={() => galleryRef.current?.click()} aria-describedby={`${baseId}-hint`}>
                <ImagePlus /> Choisir dans la galerie
              </Button>
            </div>
          </div>
        )}
      </div>
      <p id={`${baseId}-hint`} className="mt-1.5 text-xs text-ink-muted">
        JPEG, PNG ou WebP · 8 Mo maximum
      </p>
      {error ? (
        <p role="alert" className="mt-1 text-xs font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
