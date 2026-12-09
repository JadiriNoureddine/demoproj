"use client";

import { useCallback, useSyncExternalStore } from "react";
import { siteDisplayName } from "@/lib/sites/site-logic";
import { siteMembersCollection, siteRecipientsCollection, sitesCollection } from "@/lib/stores";
import type { SiteId } from "@/types/site";

export function useSites() {
  return useSyncExternalStore(sitesCollection.subscribe, sitesCollection.getSnapshot, sitesCollection.getServerSnapshot);
}

export function useSiteMembers() {
  return useSyncExternalStore(siteMembersCollection.subscribe, siteMembersCollection.getSnapshot, siteMembersCollection.getServerSnapshot);
}

export function useSiteRecipients() {
  return useSyncExternalStore(siteRecipientsCollection.subscribe, siteRecipientsCollection.getSnapshot, siteRecipientsCollection.getServerSnapshot);
}

/** Nom affiché d'une référence de chantier, mis à jour en direct (renommage). */
export function useSiteName(): (id: SiteId) => string {
  const { ready, items } = useSites();
  return useCallback((id: SiteId) => (ready ? siteDisplayName(items, id) : ""), [ready, items]);
}
