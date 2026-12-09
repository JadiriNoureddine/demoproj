"use client";

import { useEffect, useState } from "react";
import { ImageOff, LoaderCircle } from "lucide-react";
import { resolveImageUrl } from "@/lib/image-db";
import { getReportImage, REPORT_IMAGE_PREFIX } from "@/lib/reports/report-store";

type State = { status: "loading" } | { status: "ready"; url: string } | { status: "missing" };

async function resolve(ref: string): Promise<{ url: string; revoke: boolean } | null> {
  if (ref.startsWith(REPORT_IMAGE_PREFIX)) {
    const blob = await getReportImage(ref.slice(REPORT_IMAGE_PREFIX.length));
    return blob ? { url: URL.createObjectURL(blob), revoke: true } : null;
  }
  return resolveImageUrl(ref);
}

function Resolver({ imageRef, alt }: { imageRef: string; alt: string }) {
  const [state, setState] = useState<State>({ status: "loading" });
  useEffect(() => {
    let cancelled = false;
    let revoke: string | null = null;
    resolve(imageRef)
      .then((r) => {
        if (r?.revoke) revoke = r.url;
        if (cancelled) {
          if (revoke) URL.revokeObjectURL(revoke);
          return;
        }
        setState(r ? { status: "ready", url: r.url } : { status: "missing" });
      })
      .catch(() => !cancelled && setState({ status: "missing" }));
    return () => {
      cancelled = true;
      if (revoke) URL.revokeObjectURL(revoke);
    };
  }, [imageRef]);

  if (state.status === "ready") {
    // URL blob : next/image n'est pas utilisable. Proportions conservées (object-contain).
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={state.url} alt={alt} className="h-full w-full object-contain" data-report-image="ready" />;
  }
  if (state.status === "loading") {
    return <LoaderCircle className="size-5 animate-spin text-ink-muted" aria-label="Chargement de la photo" data-report-image="loading" />;
  }
  return <Unavailable />;
}

function Unavailable({ label = "Photo non disponible" }: { label?: string }) {
  return (
    <span className="flex flex-col items-center gap-1.5 p-3 text-center text-[12px] text-ink-muted" data-report-image="missing">
      <ImageOff className="size-5" aria-hidden />
      {label}
    </span>
  );
}

/** Photo d'un rapport : copie propre à l'instantané (`report:`), illustration de démo ou photo source. */
export function ReportImage({ imageRef, alt, emptyLabel }: { imageRef: string | null; alt: string; emptyLabel?: string }) {
  if (!imageRef) return <Unavailable label={emptyLabel} />;
  return <Resolver key={imageRef} imageRef={imageRef} alt={alt} />;
}
