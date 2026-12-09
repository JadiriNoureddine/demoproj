"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { SiteCollaboratorsTab } from "@/components/sites/site-collaborators-tab";
import { SiteInformationTab } from "@/components/sites/site-information-tab";
import { SiteRecipientsTab } from "@/components/sites/site-recipients-tab";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useSites } from "@/hooks/use-sites";
import { findSite } from "@/lib/sites/site-logic";
import { cn } from "@/lib/utils";
import type { SiteId } from "@/types/site";

const TABS = [
  { id: "informations", label: "Informations" },
  { id: "collaborateurs", label: "Collaborateurs" },
  { id: "destinataires", label: "Destinataires" },
] as const;
type TabId = (typeof TABS)[number]["id"];

/** Fenêtre « Gérer — [chantier] » : informations, collaborateurs affectés, destinataires. */
export function SiteManagementModal({ siteId, onOpenChange }: { siteId: SiteId | null; onOpenChange: (open: boolean) => void }) {
  const { items } = useSites();
  const site = findSite(items, siteId);
  return (
    <Dialog open={!!site} onOpenChange={onOpenChange}>
      {site ? (
        <DialogContent size="lg" title={`Gérer — ${site.name}`} description={site.location || undefined}>
          <ManagementBody key={site.id} siteId={site.id} onClose={() => onOpenChange(false)} />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

function ManagementBody({ siteId, onClose }: { siteId: SiteId; onClose: () => void }) {
  const [tab, setTab] = useState<TabId>("informations");
  const baseId = useId();
  const { items } = useSites();
  const site = findSite(items, siteId)!;

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    const index = TABS.findIndex((t) => t.id === tab);
    const next = e.key === "ArrowRight" ? (index + 1) % TABS.length : e.key === "ArrowLeft" ? (index + TABS.length - 1) % TABS.length : -1;
    if (next < 0) return;
    e.preventDefault();
    setTab(TABS[next].id);
    document.getElementById(`${baseId}-${TABS[next].id}`)?.focus();
  }

  return (
    <>
      <div className="px-5 pt-4 sm:px-6">
        <div role="tablist" aria-label="Gestion du chantier" className="flex overflow-x-auto rounded-[9px] bg-[#e9efef]">
          {TABS.map((t) => (
            <button
              key={t.id}
              id={`${baseId}-${t.id}`}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls={`${baseId}-panel`}
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => setTab(t.id)}
              onKeyDown={onKeyDown}
              className={cn(
                "min-h-12 flex-1 px-4 py-2.5 text-sm whitespace-nowrap transition-colors focus-visible:ring-[3px] focus-visible:ring-brand-teal/30 focus-visible:outline-none focus-visible:ring-inset",
                tab === t.id ? "bg-white font-bold text-[#225d50] shadow-sm" : "text-[#67797a] hover:text-ink",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div id={`${baseId}-panel`} role="tabpanel" aria-labelledby={`${baseId}-${tab}`}>
        {tab === "informations" ? <SiteInformationTab site={site} onClose={onClose} /> : null}
        {tab === "collaborateurs" ? <SiteCollaboratorsTab site={site} onClose={onClose} /> : null}
        {tab === "destinataires" ? <SiteRecipientsTab site={site} onClose={onClose} /> : null}
      </div>
    </>
  );
}
