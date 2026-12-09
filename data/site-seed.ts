/**
 * Graine de l'annuaire des chantiers (v1.4.0) : les 3 chantiers déjà présents dans la démo
 * (identifiants stables), quelques collaborateurs choisis parmi le personnel fictif et des
 * destinataires en example.com. Écrite une seule fois, uniquement si les clés sont absentes.
 */
import { PREDEFINED_SITES, SITE_IDS } from "@/data/sites";
import type { ConstructionSite, SiteMember, SiteRecipient, SiteRole } from "@/types/site";

export function buildPredefinedSites(now: string): ConstructionSite[] {
  return PREDEFINED_SITES.map((s) => ({ ...s, status: "actif", createdAt: now, updatedAt: now, archivedAt: null }));
}

/** [chantier, personne (graine Personnel), rôle] */
const MEMBERS: Array<[string, string, SiteRole]> = [
  [SITE_IDS.boujmil, "per-demo-002", "Responsable HSE"],
  [SITE_IDS.boujmil, "per-demo-001", "Chef de chantier"],
  [SITE_IDS.boujmil, "per-demo-005", "Responsable maintenance"],
  [SITE_IDS.boujmil, "per-demo-003", "Agent terrain"],
  [SITE_IDS.nord, "per-demo-010", "Chef de chantier"],
  [SITE_IDS.nord, "per-demo-011", "Agent terrain"],
  [SITE_IDS.sud, "per-demo-012", "Responsable HSE"],
];

/** Seules les personnes existantes (et hors corbeille) sont affectées. */
export function buildSiteMemberSeed(now: string, availablePersonIds: ReadonlySet<string>): SiteMember[] {
  return MEMBERS.filter(([, personId]) => availablePersonIds.has(personId)).map(([siteId, personId, role]) => ({
    id: `sm-${siteId}-${personId}`,
    siteId,
    personId,
    role,
    assignedAt: now,
  }));
}

export function buildSiteRecipientSeed(now: string): SiteRecipient[] {
  return [
    { id: `sr-${SITE_IDS.boujmil}-1`, siteId: SITE_IDS.boujmil, email: "hse.boujmil@example.com", createdAt: now, updatedAt: now },
    { id: `sr-${SITE_IDS.nord}-1`, siteId: SITE_IDS.nord, email: "chantier.nord@example.com", createdAt: now, updatedAt: now },
  ];
}
