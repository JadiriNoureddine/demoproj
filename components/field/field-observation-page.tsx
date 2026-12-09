"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CircleCheck, HardHat, Info, Plus, SearchX } from "lucide-react";
import { ObservationFormDialog } from "@/components/observations/observation-form-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { useObservations } from "@/hooks/use-observations";
import { useSites } from "@/hooks/use-sites";
import { resolveFieldSite, type FieldSiteResolution } from "@/lib/sites/site-logic";
import type { Observation } from "@/types/observation";

export const FIELD_DEMO_NOTICE =
  "Mode démonstration : les observations sont enregistrées uniquement dans ce navigateur. Aucune synchronisation entre appareils.";

function errorMessage(r: Exclude<FieldSiteResolution, { kind: "ok" }>): { title: string; text: string } {
  switch (r.kind) {
    case "missing":
      return {
        title: "Aucun chantier indiqué",
        text: "Ce lien ne précise pas de chantier. Scannez le QR code affiché sur le chantier, ou générez-le depuis « Chantiers & équipes ».",
      };
    case "unknown":
      return {
        title: "Chantier introuvable",
        text: `Le chantier « ${r.id} » n'existe pas dans ce navigateur. Il a pu être créé sur un autre appareil (aucune synchronisation dans cette démonstration) ou supprimé. Aucun chantier n'est créé automatiquement.`,
      };
    case "archived":
      return { title: "Chantier archivé", text: `Le chantier « ${r.site.name} » est archivé : il n'accepte plus de nouvelles observations.` };
    case "inactive":
      return { title: "Chantier inactif", text: `Le chantier « ${r.site.name} » est inactif : il n'accepte pas de nouvelles observations pour le moment.` };
  }
}

/** Accès terrain minimal (QR code chantier) : formulaire d'observation existant, chantier imposé. */
export function FieldObservationPage() {
  const params = useSearchParams();
  const siteParam = params.get("site");
  const sites = useSites();
  const { ready, observations } = useObservations();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<Observation[]>([]);

  const notice = (
    <p role="note" className="mt-5 flex gap-2.5 rounded-xl border border-[#e0e9ea] bg-[#e8f1f2] px-4 py-3 text-[13px] leading-relaxed text-[#4f6669]">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      {FIELD_DEMO_NOTICE}
    </p>
  );
  const back = (
    <Link href="/indicateurs" className={buttonVariants({ variant: "secondary", className: "mt-6 w-full sm:w-auto" })}>
      <ArrowLeft className="size-4" aria-hidden /> Retour à l&apos;application
    </Link>
  );

  if (!sites.ready || !ready) {
    return <div className="mx-auto mt-4 h-64 max-w-xl animate-pulse rounded-[15px] bg-white" aria-busy="true" aria-label="Chargement du chantier" />;
  }

  const resolution = resolveFieldSite(sites.items, siteParam);
  if (resolution.kind !== "ok") {
    const { title, text } = errorMessage(resolution);
    return (
      <div className="mx-auto max-w-xl">
        <Header />
        <div role="alert" className="mt-6 rounded-[15px] border border-line bg-white p-6 text-center shadow-card">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-danger/10 text-danger"><SearchX className="size-6" aria-hidden /></span>
          <h2 className="mt-4 text-lg font-bold">{title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">{text}</p>
          {back}
        </div>
        {notice}
      </div>
    );
  }

  const site = resolution.site;
  const count = observations.filter((o) => o.site === site.id).length;
  return (
    <div className="mx-auto max-w-xl">
      <Header />
      <section aria-label={`Chantier ${site.name}`} className="mt-6 rounded-[15px] border border-line bg-white p-6 shadow-card">
        <div className="flex items-center gap-3">
          <span className="inline-flex rounded-[9px] bg-[#e7f1eb] p-3 text-[#26755b]"><HardHat className="size-6" aria-hidden /></span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink-muted">Chantier</p>
            <h2 className="text-xl font-bold break-words">{site.name}</h2>
            {site.location ? <p className="text-sm text-ink-muted">{site.location}</p> : null}
          </div>
        </div>
        <p className="mt-5 text-sm text-ink-soft">Une observation ? Photo · Description · Suivi. Le chantier est déjà sélectionné.</p>
        <Button size="lg" className="mt-4 w-full" onClick={() => setOpen(true)}>
          <Plus className="size-5" aria-hidden /> Nouvelle observation
        </Button>
        {saved.length ? (
          <ul className="mt-4 space-y-2" aria-live="polite">
            {saved.map((o) => (
              <li key={o.id} className="flex gap-2 rounded-lg bg-[#e7f3ef] px-3 py-2 text-[13px] text-[#286c51]">
                <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden /> Observation {o.id} enregistrée pour ce chantier.
              </li>
            ))}
          </ul>
        ) : null}
        <p className="mt-4 text-xs text-ink-muted">{count} observation{count > 1 ? "s" : ""} enregistrée{count > 1 ? "s" : ""} pour ce chantier dans ce navigateur.</p>
      </section>
      {notice}
      {back}
      <ObservationFormDialog open={open} onOpenChange={setOpen} lockedSite={site.id} onSaved={(o) => setSaved((list) => [o, ...list])} />
    </div>
  );
}

function Header() {
  return (
    <>
      <p className="text-[11px] font-bold tracking-[0.18em] text-ink-muted">GMC · SANTÉ, SÉCURITÉ &amp; ENVIRONNEMENT</p>
      <h1 className="mt-3 text-[28px] font-bold tracking-tight">Signalement terrain</h1>
      <p className="mt-1 text-ink-muted">HSE · Observer pour agir</p>
    </>
  );
}
