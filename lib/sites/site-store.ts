/**
 * Accès à l'annuaire des chantiers depuis les actions des autres modules (côté client).
 */
import { StorageWriteError } from "@/lib/storage/kv";
import { findSite, firstAssignableSite, isArchived, siteDisplayName } from "@/lib/sites/site-logic";
import { normalizeSiteRef } from "@/lib/sites/site-ref";
import { sitesCollection } from "@/lib/stores";
import type { SiteId } from "@/types/site";

/** Chantier proposé par défaut pour un nouvel enregistrement (premier chantier actif). */
export function defaultSiteId(): SiteId {
  return firstAssignableSite(sitesCollection.items());
}

export function siteNameOf(id: SiteId): string {
  return siteDisplayName(sitesCollection.items(), id);
}

/**
 * Vérifie qu'un enregistrement peut être rattaché à ce chantier et renvoie l'identifiant
 * normalisé. Conserver le chantier d'origine d'un enregistrement existant est toujours permis
 * (historique) ; un nouveau rattachement exige un chantier actif et non archivé.
 */
export function assertSiteAssignable(ref: string, previous?: string | null): SiteId {
  const id = normalizeSiteRef(ref);
  if (!id) throw new StorageWriteError("Sélectionnez un chantier.");
  if (previous && normalizeSiteRef(previous) === id) return id;
  const site = findSite(sitesCollection.items(), id);
  if (!site) throw new StorageWriteError("Chantier introuvable dans l'annuaire des chantiers.");
  if (isArchived(site)) throw new StorageWriteError(`Le chantier « ${site.name} » est archivé : il n'accepte plus de nouveaux enregistrements.`);
  if (site.status !== "actif") throw new StorageWriteError(`Le chantier « ${site.name} » est inactif : il n'accepte plus de nouveaux enregistrements.`);
  return id;
}

/** Chantier par défaut d'un formulaire : celui proposé s'il est actif, sinon le premier actif. */
export function assignableOrDefault(ref: string | null | undefined): SiteId {
  const id = normalizeSiteRef(ref);
  const site = findSite(sitesCollection.items(), id);
  return site && !isArchived(site) && site.status === "actif" ? site.id : defaultSiteId();
}
