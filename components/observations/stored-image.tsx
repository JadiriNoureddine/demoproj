"use client";

import { ImageOff, LoaderCircle } from "lucide-react";
import { useImageUrl } from "@/hooks/use-image-url";
import { cn } from "@/lib/utils";
import type { ImageRef } from "@/types/observation";

function ImageResolver({
  imageRef,
  alt,
  className,
  emptyLabel,
}: {
  imageRef: ImageRef | null;
  alt: string;
  className?: string;
  emptyLabel: string;
}) {
  const state = useImageUrl(imageRef);

  if (state.status === "ready") {
    return (
      // Les URL blob issues d'IndexedDB ne peuvent pas passer par next/image.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={state.url} alt={alt} className={cn("h-full w-full object-cover", className)} />
    );
  }

  return (
    <div className={cn("flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-sm text-ink-muted", className)}>
      {state.status === "loading" ? (
        <LoaderCircle className="size-5 animate-spin" aria-label="Chargement de la photo" />
      ) : (
        <>
          <ImageOff className="size-6 text-ink-faint" aria-hidden />
          <span>{state.status === "missing" ? "Photo introuvable dans le stockage local" : emptyLabel}</span>
        </>
      )}
    </div>
  );
}

/** Affiche une photo stockée (IndexedDB ou illustration de démo). */
export function StoredImage({
  imageRef,
  alt,
  className,
  emptyLabel = "Photo non fournie",
}: {
  imageRef: ImageRef | null;
  alt: string;
  className?: string;
  emptyLabel?: string;
}) {
  // La clé réinitialise l'état lorsque la référence change.
  return <ImageResolver key={imageRef ?? "none"} imageRef={imageRef} alt={alt} className={className} emptyLabel={emptyLabel} />;
}
