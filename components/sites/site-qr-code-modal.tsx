"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Copy, Download, Printer, Share2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { SiteQrPoster } from "@/components/sites/site-qr-poster";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { usePrintSlot } from "@/hooks/use-print-slot";
import { useSites } from "@/hooks/use-sites";
import { findSite, fieldAccessUrl, isSelectable } from "@/lib/sites/site-logic";
import { qrFileName, qrPngDataUrl } from "@/lib/sites/qr";
import type { ConstructionSite, SiteId } from "@/types/site";

const noop = () => () => {};
/** Origine de l'application (navigateur uniquement, jamais de domaine codé en dur). */
function useOrigin(): string {
  return useSyncExternalStore(noop, () => window.location.origin, () => "");
}

export function SiteQrCodeModal({ siteId, onOpenChange }: { siteId: SiteId | null; onOpenChange: (open: boolean) => void }) {
  const { items } = useSites();
  const site = findSite(items, siteId);
  return (
    <Dialog open={!!site} onOpenChange={onOpenChange}>
      {site ? (
        <DialogContent size="md" title="QR code chantier" description="Affiche à imprimer et à placer sur le chantier.">
          <QrBody site={site} />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

function QrBody({ site }: { site: ConstructionSite }) {
  const origin = useOrigin();
  const url = origin ? fieldAccessUrl(origin, site.id) : "";
  const [qr, setQr] = useState<{ url: string; dataUrl: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const linkRef = useRef<HTMLInputElement>(null);
  const canShare = useSyncExternalStore(noop, () => typeof navigator.share === "function", () => false);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    qrPngDataUrl(url)
      .then((dataUrl) => !cancelled && setQr({ url, dataUrl }))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [url]);
  const dataUrl = qr?.url === url ? qr.dataUrl : null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Lien copié");
    } catch {
      linkRef.current?.focus();
      linkRef.current?.select();
      toast.error("Copie automatique impossible", { description: "Le lien est sélectionné : copiez-le avec Ctrl+C (ou Cmd+C)." });
    }
  }

  async function share() {
    try {
      await navigator.share({ title: `QR chantier — ${site.name}`, text: "Signaler une observation HSE sur ce chantier", url });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      await copy();
    }
  }

  function download() {
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = qrFileName(site.name, site.id);
    document.body.append(a);
    a.click();
    a.remove();
    toast.success("QR code téléchargé", { description: a.download });
  }

  return (
    <>
      <DialogBody>
        <SiteQrPoster site={site} qrDataUrl={dataUrl} url={url} />
        {failed ? <p role="alert" className="mt-3 text-center text-sm text-danger">Le QR code n&apos;a pas pu être généré.</p> : null}
        {!isSelectable(site) ? (
          <p role="status" className="mt-4 flex gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            Chantier inactif : le lien affichera un message d&apos;erreur tant que le chantier n&apos;est pas réactivé.
          </p>
        ) : null}
        <label htmlFor="qr-url" className="mt-5 block text-xs font-semibold text-ink-muted">Lien du QR code</label>
        <input id="qr-url" ref={linkRef} readOnly value={url} onFocus={(e) => e.currentTarget.select()}
          className="mt-1 w-full rounded-lg border border-line bg-surface-subtle px-3 py-2 text-xs text-ink-soft" />
        <p className="mt-3 rounded-lg bg-[#eef5f3] px-3 py-2 text-xs text-[#4f6c66]">
          Le lien contient uniquement l&apos;identifiant du chantier. Démonstration : les observations saisies après un scan restent dans le
          navigateur de l&apos;appareil utilisé (aucune synchronisation entre appareils).
        </p>
      </DialogBody>
      <DialogFooter className="flex-wrap">
        <Button type="button" variant="secondary" onClick={copy} disabled={!url}><Copy className="size-4" aria-hidden /> Copier le lien</Button>
        {canShare ? <Button type="button" variant="secondary" onClick={share}><Share2 className="size-4" aria-hidden /> Partager</Button> : null}
        <Button type="button" variant="secondary" onClick={download} disabled={!dataUrl}><Download className="size-4" aria-hidden /> Télécharger le QR code</Button>
        <Button type="button" onClick={() => window.print()} disabled={!dataUrl}><Printer className="size-4" aria-hidden /> Imprimer l&apos;affiche</Button>
      </DialogFooter>
      {dataUrl ? <PrintablePoster site={site} dataUrl={dataUrl} url={url} /> : null}
    </>
  );
}

/** Version imprimée : seule l'affiche est imprimée (navigation et fenêtre masquées). */
function PrintablePoster({ site, dataUrl, url }: { site: ConstructionSite; dataUrl: string; url: string }) {
  const active = usePrintSlot();
  if (typeof document === "undefined" || !active) return null;
  return createPortal(
    <div className="print-report" aria-hidden>
      <SiteQrPoster site={site} qrDataUrl={dataUrl} url={url} print />
    </div>,
    document.body,
  );
}
