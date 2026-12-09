"use client";

import { useMemo, useState } from "react";
import { FlaskConical, HardHat, Plus, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { ArchivedSitesSection } from "@/components/sites/archived-sites-section";
import { SiteCard } from "@/components/sites/site-card";
import { CreateSiteDialog } from "@/components/sites/site-form";
import { SiteManagementModal } from "@/components/sites/site-management-modal";
import { SiteQrCodeModal } from "@/components/sites/site-qr-code-modal";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { usePersonnel } from "@/hooks/use-personnel";
import { useObservations } from "@/hooks/use-observations";
import { useSiteMembers, useSiteRecipients, useSites } from "@/hooks/use-sites";
import { currentSiteDependencies, deleteOrArchiveSite } from "@/lib/sites/site-actions";
import { bySiteOrder, describeDependencies, isArchived, siteCounters, type SiteDependencies } from "@/lib/sites/site-logic";
import type { ConstructionSite, SiteId } from "@/types/site";

export function SitesPage() {
  const sites = useSites();
  const members = useSiteMembers();
  const recipients = useSiteRecipients();
  const { ready, observations, persistent } = useObservations();
  const people = usePersonnel();
  const [creating, setCreating] = useState(false);
  const [managing, setManaging] = useState<SiteId | null>(null);
  const [qrFor, setQrFor] = useState<SiteId | null>(null);
  const [deleting, setDeleting] = useState<{ site: ConstructionSite; deps: SiteDependencies } | null>(null);

  const loaded = sites.ready && ready && members.ready && recipients.ready && people.ready;
  const current = useMemo(
    () => sites.items.filter((s) => !isArchived(s)).sort(bySiteOrder),
    [sites.items],
  );
  const archived = sites.items.filter(isArchived);

  function confirmDelete() {
    if (!deleting) return;
    try {
      const result = deleteOrArchiveSite(deleting.site.id);
      toast.success(result === "archived" ? "Chantier archivé" : "Chantier supprimé", {
        description: result === "archived" ? `${deleting.site.name} reste disponible dans « Chantiers archivés ».` : deleting.site.name,
      });
    } catch (error) {
      toast.error("Action impossible", { description: error instanceof Error ? error.message : undefined });
    }
    setDeleting(null);
  }

  const depsText = deleting ? describeDependencies(deleting.deps) : [];

  return (
    <div>
      <p className="text-[11px] font-bold tracking-[0.18em] text-ink-muted">GMC · SANTÉ, SÉCURITÉ &amp; ENVIRONNEMENT</p>
      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-[34px]">Chantiers &amp; équipes</h1>
          <p className="mt-1.5 text-ink-muted">Les bons responsables, sur le bon chantier.</p>
        </div>
        <Button size="lg" onClick={() => setCreating(true)} className="w-full sm:w-auto">
          <Plus className="size-5" /> Créer un chantier
        </Button>
      </div>

      {loaded && !persistent ? (
        <div role="status" className="mt-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          Le stockage local de ce navigateur est indisponible : les modifications ne seront pas conservées après le rechargement.
        </div>
      ) : null}

      {!loaded ? (
        <div className="mt-6 grid gap-[22px] lg:grid-cols-2" aria-busy="true" aria-label="Chargement des chantiers">
          {[0, 1].map((i) => <div key={i} className="h-[380px] animate-pulse rounded-[15px] bg-white" />)}
        </div>
      ) : current.length === 0 ? (
        <div className="mt-6 flex flex-col items-center rounded-[15px] border border-dashed border-line bg-white px-6 py-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-[#e7f1eb] text-[#26755b]"><HardHat className="size-6" /></span>
          <h2 className="mt-4 font-bold">Aucun chantier actif ou inactif</h2>
          <p className="mt-1 max-w-sm text-sm text-ink-muted">Créez un chantier pour y affecter une équipe et générer son QR code.</p>
          <Button className="mt-5" onClick={() => setCreating(true)}><Plus /> Créer un chantier</Button>
        </div>
      ) : (
        <div className="mt-6 grid gap-[22px] lg:grid-cols-2">
          {current.map((site) => (
            <SiteCard
              key={site.id}
              site={site}
              counters={siteCounters(site.id, { observations, members: members.items, recipients: recipients.items, people: people.items })}
              onQr={() => setQrFor(site.id)}
              onManage={() => setManaging(site.id)}
              onDelete={() => setDeleting({ site, deps: currentSiteDependencies(site.id) })}
            />
          ))}
        </div>
      )}

      {loaded ? <ArchivedSitesSection sites={archived} /> : null}

      <p className="mt-8 inline-flex items-center gap-1.5 text-xs text-ink-muted">
        <FlaskConical className="size-3.5" /> Version de démonstration · données fictives
      </p>

      <CreateSiteDialog open={creating} onOpenChange={setCreating} />
      <SiteManagementModal siteId={managing} onOpenChange={(open) => !open && setManaging(null)} />
      <SiteQrCodeModal siteId={qrFor} onOpenChange={(open) => !open && setQrFor(null)} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={deleting?.deps.total ? "Archiver ce chantier ?" : "Supprimer définitivement ce chantier ?"}
        tone={deleting?.deps.total ? "default" : "destructive"}
        description={
          deleting?.deps.total ? (
            <>
              « {deleting.site.name} » est lié à : {depsText.join(", ")}. Il sera <strong>archivé</strong> plutôt que supprimé : aucune
              donnée n&apos;est effacée, l&apos;historique reste consultable et le chantier peut être restauré.
            </>
          ) : (
            <>« {deleting?.site.name} » n&apos;a aucune donnée liée. Il sera supprimé définitivement de l&apos;annuaire.</>
          )
        }
        confirmLabel={deleting?.deps.total ? "Archiver" : "Supprimer"}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
