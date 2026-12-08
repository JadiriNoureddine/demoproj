"use client";

import { useEffect, useState } from "react";
import { resolveImageUrl } from "@/lib/image-db";
import type { ImageRef } from "@/types/observation";

type ImageState =
  | { status: "empty" }
  | { status: "loading" }
  | { status: "ready"; url: string }
  | { status: "missing" };

/**
 * Résout une référence d'image (IndexedDB ou illustration de démo) en URL.
 * Le composant appelant doit être « keyé » par la référence pour réinitialiser l'état.
 */
export function useImageUrl(ref: ImageRef | null): ImageState {
  const [state, setState] = useState<ImageState>(ref ? { status: "loading" } : { status: "empty" });

  useEffect(() => {
    if (!ref) return;
    let cancelled = false;
    let revokeUrl: string | null = null;
    resolveImageUrl(ref)
      .then((result) => {
        if (!result) {
          if (!cancelled) setState({ status: "missing" });
          return;
        }
        if (result.revoke) revokeUrl = result.url;
        if (cancelled) {
          if (revokeUrl) URL.revokeObjectURL(revokeUrl);
          return;
        }
        setState({ status: "ready", url: result.url });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "missing" });
      });
    return () => {
      cancelled = true;
      if (revokeUrl) URL.revokeObjectURL(revokeUrl);
    };
  }, [ref]);

  return state;
}
