/* eslint-disable @next/next/no-img-element -- image générée localement (data URL) */
import type { ConstructionSite } from "@/types/site";

/** Affiche du QR code (fenêtre et version imprimée). */
export function SiteQrPoster({ site, qrDataUrl, url, print = false }: { site: ConstructionSite; qrDataUrl: string | null; url: string; print?: boolean }) {
  return (
    <div className={print ? "mx-auto max-w-[150mm] pt-[12mm] text-center text-[#183143]" : "text-center text-ink"}>
      <span className="inline-block rounded-[15px] bg-[#086333] px-4 py-3.5 text-[32px] leading-none font-bold tracking-tight text-white">HSE</span>
      <p className={print ? "mt-6 text-[22pt] font-bold" : "mt-5 text-[23px] font-bold"}>HSE · Observer pour agir</p>
      <p className={print ? "mt-2 text-[16pt]" : "mt-2 text-ink-muted"}>{site.name}</p>
      <div className={print ? "mx-auto my-[8mm] w-[95mm]" : "mx-auto my-5 w-[280px] max-w-full"}>
        {qrDataUrl ? (
          <img src={qrDataUrl} alt={`QR code du chantier ${site.name} : ${url}`} width={768} height={768} className="h-auto w-full [image-rendering:pixelated]" />
        ) : (
          <div className="aspect-square w-full animate-pulse rounded-lg bg-surface-muted" aria-label="Génération du QR code…" />
        )}
      </div>
      <p className={print ? "text-[16pt] font-bold" : "font-bold"}>Une observation ? Scannez ici.</p>
      <p className={print ? "mt-1 text-[12pt]" : "mt-1 text-ink-muted"}>Photo · Description · Suivi</p>
      <p className={print ? "mt-4 text-[9pt] text-[#687780]" : "mt-3 text-xs text-ink-muted"}>Version de démonstration · Accès non authentifié.</p>
      {print ? <p className="mt-1 text-[8pt] break-all text-[#687780]">{url}</p> : null}
    </div>
  );
}
