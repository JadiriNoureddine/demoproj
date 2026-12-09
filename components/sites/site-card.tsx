"use client";

import { ChevronRight, HardHat, Mail, QrCode, Users } from "lucide-react";
import type { SiteCounters } from "@/lib/sites/site-logic";
import { cn } from "@/lib/utils";
import type { ConstructionSite } from "@/types/site";

const plural = (n: number, one: string, many: string) => (n > 1 ? many : one);

export function SiteCard({
  site,
  counters,
  onQr,
  onManage,
  onDelete,
}: {
  site: ConstructionSite;
  counters: SiteCounters;
  onQr: () => void;
  onManage: () => void;
  onDelete: () => void;
}) {
  const active = site.status === "actif";
  return (
    <article aria-label={site.name} className="flex min-w-0 flex-col rounded-[15px] border border-[#e8ecee] bg-white p-6 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex rounded-[9px] bg-[#e7f1eb] p-3 text-[#26755b]">
          <HardHat className="size-6" aria-hidden />
        </span>
        <span className={cn("rounded px-2 py-1 text-xs font-semibold", active ? "bg-[#e7f1eb] text-[#26755b]" : "bg-[#eceff1] text-[#68747a]")}>
          {active ? "Actif" : "Inactif"}
        </span>
      </div>
      <h2 className="mt-6 text-xl font-bold break-words">{site.name}</h2>
      <p className="mt-1 text-ink-muted">{site.location || "Localisation à renseigner"}</p>

      <div className="mt-6 flex flex-wrap gap-x-10 gap-y-3">
        <div>
          <p className="text-2xl font-bold tabular-nums">{counters.observations}</p>
          <p className="text-[13px] text-ink-muted">{plural(counters.observations, "observation", "observations")}</p>
        </div>
        <div>
          <p className="text-2xl font-bold tabular-nums">{counters.collaborators}</p>
          <p className="text-[13px] text-ink-muted">{plural(counters.collaborators, "collaborateur", "collaborateurs")}</p>
        </div>
      </div>
      <p className="mt-5 flex items-center gap-2 text-[13px] text-ink-muted">
        <Mail className="size-4 shrink-0" aria-hidden />
        {counters.recipients
          ? `${counters.recipients} destinataire(s) enregistré(s)`
          : "Aucun destinataire enregistré"}
      </p>
      <p className="mt-1.5 flex items-center gap-2 text-[13px] text-ink-muted">
        <Users className="size-4 shrink-0" aria-hidden />
        {counters.personnel
          ? `${counters.personnel} ${plural(counters.personnel, "personne rattachée", "personnes rattachées")} (Personnel et formations)`
          : "Aucune personne rattachée dans Personnel et formations"}
      </p>
      {counters.observations === 0 && counters.collaborators === 0 ? (
        <p className="mt-3 rounded-lg bg-surface-subtle px-3 py-2 text-xs text-ink-muted">
          Aucune observation ni collaborateur pour l&apos;instant : affectez l&apos;équipe depuis « Gérer » et affichez le QR code sur le chantier.
        </p>
      ) : null}

      <hr className="mt-6 mb-4 border-[#e9edef]" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onQr}
          className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-3.5 py-2.5 text-sm font-semibold text-ink shadow-xs transition-colors hover:bg-surface-muted focus-visible:ring-[3px] focus-visible:ring-brand-teal/30 focus-visible:outline-none">
          <QrCode className="size-4" aria-hidden /> QR chantier
        </button>
        <button type="button" onClick={onManage} aria-label={`Gérer ${site.name}`}
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2.5 text-sm font-bold text-[#216c54] transition-colors hover:bg-[#e7f1eb] focus-visible:ring-[3px] focus-visible:ring-brand-teal/30 focus-visible:outline-none">
          Gérer <ChevronRight className="size-4" aria-hidden />
        </button>
      </div>
      <div>
        <button type="button" onClick={onDelete} aria-label={`Supprimer ${site.name}`}
          className="mt-2 rounded-lg border border-[#b85c60] bg-white px-4 py-2.5 text-sm font-semibold text-[#a43339] transition-colors hover:bg-[#fbeeee] focus-visible:ring-[3px] focus-visible:ring-danger/30 focus-visible:outline-none">
          Supprimer
        </button>
      </div>
    </article>
  );
}
