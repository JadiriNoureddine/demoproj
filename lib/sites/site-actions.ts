/**
 * Actions de l'annuaire des chantiers (v1.4.0). Chaque modification est écrite en une seule
 * opération atomique ; aucune suppression en cascade n'est jamais effectuée.
 */
import { change, commit } from "@/lib/storage/collection";
import { StorageWriteError } from "@/lib/storage/kv";
import {
  findSite,
  hasNameConflict,
  isSelectable,
  normalizeEmail,
  siteDependencies,
  validateRecipientEmail,
  validateSiteInput,
  type SiteDependencies,
  type SiteInput,
} from "@/lib/sites/site-logic";
import {
  equipmentCollection,
  inspectionsCollection,
  monthlyReportsCollection,
  observationsCollection,
  occurrencesCollection,
  personnelCollection,
  siteMembersCollection,
  siteRecipientsCollection,
  sitesCollection,
} from "@/lib/stores";
import { randomId } from "@/lib/utils";
import { SITE_ROLES, type ConstructionSite, type SiteId, type SiteMember, type SiteRecipient, type SiteRole } from "@/types/site";

export class SiteError extends StorageWriteError {}

function clean(input: SiteInput): SiteInput {
  return {
    name: input.name.replace(/\s+/g, " ").trim(),
    location: input.location.replace(/\s+/g, " ").trim(),
    description: input.description.trim(),
    status: input.status === "inactif" ? "inactif" : "actif",
  };
}

function requireSite(id: SiteId): ConstructionSite {
  const site = findSite(sitesCollection.items(), id);
  if (!site) throw new SiteError("Chantier introuvable : il a peut-être été modifié dans un autre onglet.");
  return site;
}

export function createSite(input: SiteInput): ConstructionSite {
  const sites = sitesCollection.items();
  const values = clean(input);
  const first = Object.values(validateSiteInput(values, sites))[0];
  if (first) throw new SiteError(first);
  const now = new Date().toISOString();
  let id = `site-${randomId().slice(0, 8)}`;
  while (sites.some((s) => s.id === id)) id = `site-${randomId().slice(0, 8)}`;
  const site: ConstructionSite = { ...values, id, createdAt: now, updatedAt: now, archivedAt: null };
  commit([change(sitesCollection, [...sites, site])]);
  return site;
}

/** Modification : l'identifiant ne change jamais, les enregistrements liés restent rattachés. */
export function updateSite(id: SiteId, input: SiteInput): ConstructionSite {
  const sites = sitesCollection.items();
  const current = requireSite(id);
  const values = clean(input);
  const first = Object.values(validateSiteInput(values, sites, id))[0];
  if (first) throw new SiteError(first);
  const site: ConstructionSite = { ...current, ...values, updatedAt: new Date().toISOString() };
  commit([change(sitesCollection, sites.map((s) => (s.id === id ? site : s)))]);
  return site;
}

export function currentSiteDependencies(id: SiteId): SiteDependencies {
  return siteDependencies(id, {
    observations: observationsCollection.items(),
    equipment: equipmentCollection.items(),
    inspections: inspectionsCollection.items(),
    people: personnelCollection.items(),
    members: siteMembersCollection.items(),
    recipients: siteRecipientsCollection.items(),
    monthlyReports: monthlyReportsCollection.items(),
    occurrences: occurrencesCollection.items(),
  });
}

/**
 * « Supprimer » : un chantier lié à des données est archivé (rien n'est effacé) ; un chantier
 * sans aucune donnée liée est supprimé définitivement.
 */
export function deleteOrArchiveSite(id: SiteId): "archived" | "deleted" {
  const sites = sitesCollection.items();
  requireSite(id);
  if (currentSiteDependencies(id).total > 0) {
    const now = new Date().toISOString();
    commit([change(sitesCollection, sites.map((s) => (s.id === id ? { ...s, archivedAt: now, updatedAt: now } : s)))]);
    return "archived";
  }
  commit([change(sitesCollection, sites.filter((s) => s.id !== id))]);
  return "deleted";
}

/** Restauration avec le même identifiant ; un nouveau nom est exigé en cas de conflit. */
export function restoreSite(id: SiteId, newName?: string): ConstructionSite {
  const sites = sitesCollection.items();
  const current = requireSite(id);
  const name = (newName ?? current.name).replace(/\s+/g, " ").trim();
  if (!name) throw new SiteError("Le nom du chantier est obligatoire.");
  if (hasNameConflict(name, sites, id)) {
    throw new SiteError(`Un chantier actif porte déjà le nom « ${name} » : choisissez un autre nom pour restaurer celui-ci.`);
  }
  const site: ConstructionSite = { ...current, name, archivedAt: null, updatedAt: new Date().toISOString() };
  commit([change(sitesCollection, sites.map((s) => (s.id === id ? site : s)))]);
  return site;
}

// ---------------------------------------------------------------- Collaborateurs

export function addSiteMember(siteId: SiteId, personId: string, role: SiteRole): SiteMember {
  const site = requireSite(siteId);
  if (!isSelectable(site)) throw new SiteError("Ce chantier est inactif ou archivé : aucune nouvelle affectation n'est possible.");
  const person = personnelCollection.items().find((p) => p.id === personId);
  if (!person || person.deletedAt) throw new SiteError("Sélectionnez une personne active du module Personnel.");
  if (!SITE_ROLES.includes(role)) throw new SiteError("Rôle inconnu.");
  const members = siteMembersCollection.items();
  if (members.some((m) => m.siteId === siteId && m.personId === personId)) {
    throw new SiteError("Cette personne est déjà affectée à ce chantier.");
  }
  const member: SiteMember = { id: `sm-${randomId()}`, siteId, personId, role, assignedAt: new Date().toISOString() };
  commit([change(siteMembersCollection, [...members, member])]);
  return member;
}

export function updateSiteMemberRole(memberId: string, role: SiteRole) {
  if (!SITE_ROLES.includes(role)) throw new SiteError("Rôle inconnu.");
  const members = siteMembersCollection.items();
  if (!members.some((m) => m.id === memberId)) throw new SiteError("Affectation introuvable.");
  commit([change(siteMembersCollection, members.map((m) => (m.id === memberId ? { ...m, role } : m)))]);
}

/** Retire l'affectation seulement : la fiche, les formations et l'historique sont conservés. */
export function removeSiteMember(memberId: string) {
  commit([change(siteMembersCollection, siteMembersCollection.items().filter((m) => m.id !== memberId))]);
}

// ---------------------------------------------------------------- Destinataires

export function addSiteRecipient(siteId: SiteId, email: string): SiteRecipient {
  requireSite(siteId);
  const recipients = siteRecipientsCollection.items();
  const error = validateRecipientEmail(email, siteId, recipients);
  if (error) throw new SiteError(error);
  const now = new Date().toISOString();
  const recipient: SiteRecipient = { id: `sr-${randomId()}`, siteId, email: normalizeEmail(email), createdAt: now, updatedAt: now };
  commit([change(siteRecipientsCollection, [...recipients, recipient])]);
  return recipient;
}

export function updateSiteRecipient(id: string, email: string): SiteRecipient {
  const recipients = siteRecipientsCollection.items();
  const current = recipients.find((r) => r.id === id);
  if (!current) throw new SiteError("Destinataire introuvable.");
  const error = validateRecipientEmail(email, current.siteId, recipients, id);
  if (error) throw new SiteError(error);
  const updated: SiteRecipient = { ...current, email: normalizeEmail(email), updatedAt: new Date().toISOString() };
  commit([change(siteRecipientsCollection, recipients.map((r) => (r.id === id ? updated : r)))]);
  return updated;
}

export function removeSiteRecipient(id: string) {
  commit([change(siteRecipientsCollection, siteRecipientsCollection.items().filter((r) => r.id !== id))]);
}
